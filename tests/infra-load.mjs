import { handler } from "../netlify/lib/cloud.mjs";
import { configuration, database } from "../netlify/lib/environment.mjs";
import { cleanupSessions } from "../netlify/lib/sessions.mjs";
import { randomUUID, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
const cfg = configuration();
assert(cfg.local && process.env.PB_LOAD === "disposable");
const db = database(cfg),
  wire = process.env.PB_WIRE === "2";
Object.assign(process.env, {
  PB_SESSION_DAILY: "500",
  PB_SESSION_READ_BUDGET: "5000000",
  PB_SESSION_WRITE_BUDGET: "5000000",
  PB_BUDGET_BYTES: "524288000",
});
const run = db.runTransaction.bind(db);
let m;
function reset() {
  m = {
    calls: 0,
    reads: 0,
    writes: 0,
    retries: 0,
    inBytes: 0,
    outBytes: 0,
    denied: 0,
    reconnected: 0,
    ms: [],
  };
}
db.runTransaction = (fn, opts) => {
  let attempt = 0;
  return run((tx) => {
    if (attempt++) m.retries++;
    for (const [method, count] of [
      ["get", "reads"],
      ["set", "writes"],
    ]) {
      const original = tx[method].bind(tx);
      tx[method] = (...args) => {
        m[count]++;
        return original(...args);
      };
    }
    return fn(tx);
  }, opts);
};
const token = () => randomBytes(32).toString("base64url");
async function send(r, op, t, b = {}, next, status = 200) {
  const body = JSON.stringify(b);
  const start = performance.now();
  const response = await handler({
    path: "/api/sessions/" + r.id + "/" + op,
    httpMethod: "POST",
    headers: {
      "content-type": "application/json",
      origin: cfg.origin,
      authorization: "Bearer " + t,
      "idempotency-key": randomUUID(),
      "x-session-next": next,
      "x-nf-client-connection-ip": r.id,
      "accept-encoding": "gzip",
      ...(wire && { "x-session-wire": "2" }),
    },
    body,
  });
  m.calls++;
  m.inBytes += Buffer.byteLength(body);
  m.outBytes += Buffer.byteLength(
    response.body,
    response.isBase64Encoded ? "base64" : "utf8",
  );
  m.ms.push(performance.now() - start);
  assert.equal(response.statusCode, status, op + " " + response.statusCode);
  if (status === 403) m.denied++;
  if (response.isBase64Encoded)
    return JSON.parse(
      (await import("node:zlib")).gunzipSync(
        Buffer.from(response.body, "base64"),
      ),
    ).data;
  return JSON.parse(response.body).data;
}
const rooms = [];
const tracks = Array.from({ length: 20 }, (_, i) => ({
  title: "Track " + i,
  artist: "Band " + i,
}));
function report(n, stage) {
  const { ms, ...counts } = m;
  ms.sort((a, b) => a - b);
  console.log(
    JSON.stringify({
      n,
      stage,
      ...counts,
      p50: +ms[Math.ceil(ms.length * 0.5) - 1].toFixed(2),
      p95: +ms[Math.ceil(ms.length * 0.95) - 1].toFixed(2),
    }),
  );
}
for (const n of [1, 10, 50, 100, 500]) {
  reset();
  while (rooms.length < n) {
    const r = {
      id: randomUUID(),
      h: token(),
      a: token(),
      b: token(),
      i: token(),
    };
    await send(
      r,
      "create",
      r.h,
      {
        tracks,
        capacity: 4,
        order: "Votes",
        permission: "Open",
        minutes: 120,
        mode: "Voting",
        name: "Fixture",
        nick: "",
        voting: true,
      },
      r.i,
    );
    await send(r, "join", r.i, { nick: "A" }, r.a);
    r.rev = (await send(r, "join", r.i, { nick: "B" }, r.b)).rev;
    rooms.push(r);
  }
  report(n, "setup");
  reset();
  let index = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (index < n) {
        const r = rooms[index++];
        assert((await send(r, "state", r.h, { rev: r.rev })).unchanged);
        const on = !r.on;
        await Promise.all(
          [r.a, r.b].map((t) => send(r, "vote", t, { item: 1, on })),
        );
        const full = await send(r, "state", r.h);
        const item = full.queue[0];
        assert.equal(item.votes ?? item[7], on ? 2 : 0);
        assert.equal(full.rev, r.rev + 2);
        r.rev = full.rev;
        r.on = on;
        m.reconnected++;
        await send(r, "state", token(), {}, undefined, 403);
      }
    }),
  );
  report(n, "wave");
}
let deleted = 0;
const start = performance.now();
while (deleted < 500) {
  const count = await cleanupSessions(db, Date.now() + 86400000);
  assert(count > 0);
  deleted += count;
}
console.log("cleanup", deleted, (performance.now() - start).toFixed(1));
