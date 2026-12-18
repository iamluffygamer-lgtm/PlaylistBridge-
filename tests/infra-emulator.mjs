import assert from "node:assert/strict";
import { randomUUID as uuid, randomBytes } from "node:crypto";
import { database, configuration } from "../netlify/lib/environment.mjs";
import { gunzipSync } from "node:zlib";
const cfg = configuration();
assert(cfg.local);
const db = database(cfg);
Object.assign(process.env, {
  PB_SESSION_DAILY: "15",
  PB_SESSION_READ_BUDGET: "50000",
  PB_SESSION_WRITE_BUDGET: "40000",
  PB_SESSION_MUTATIONS: "60",
});
const A = (await import("../netlify/lib/cloud.mjs?A")).handler,
  B = (await import("../netlify/lib/cloud.mjs?B")).handler;
const secret = () => randomBytes(32).toString("base64url");
const host = secret(),
  guest = secret(),
  invite = secret(),
  room = uuid();
let rev = 0,
  measure = true;
async function call(
  op,
  body = {},
  auth = host,
  status = 200,
  { next, instance = A, ip = "wire", id = room } = {},
) {
  const res = await instance({
    path: "/api/sessions/" + id + "/" + op,
    httpMethod: "POST",
    headers: {
      origin: cfg.origin,
      authorization: "Bearer " + auth,
      "content-type": "application/json",
      "x-session-wire": "2",
      "if-match": String(rev),
      "x-session-next": next,
      "idempotency-key": uuid(),
      "x-nf-client-connection-ip": ip,
      "accept-encoding": "gzip",
    },
    body: JSON.stringify(body),
  });
  assert.equal(res.statusCode, status, op + " " + res.statusCode);
  assert.equal(res.headers["Cache-Control"], "private, no-store");
  const data = JSON.parse(
    res.isBase64Encoded
      ? gunzipSync(Buffer.from(res.body, "base64"))
      : res.body,
  ).data;
  if (measure && op === "state" && status === 200)
    console.log(
      "wire bytes",
      data.delta || (data.unchanged ? "unchanged" : "full"),
      Buffer.byteLength(res.body, res.isBase64Encoded ? "base64" : "utf8"),
    );
  if (data?.rev) rev = Math.max(rev, data.rev);
  return data;
}
const initial = {
  name: "Test",
  nick: "",
  tracks: Array.from({ length: 100 }, (_, i) => ({
    title: "Sample " + i,
    artist: "Artist",
  })),
  mode: "Listening",
  order: "Votes",
  minutes: 120,
  capacity: 4,
  permission: "Open",
  voting: true,
};
const config = { next: invite };
process.env.PB_SESSION_WRITE_BUDGET = "1";
await call("create", initial, host, 507, config);
process.env.PB_SESSION_WRITE_BUDGET = "40000";
await call("create", initial, host, 200, config);
await call("join", { nick: "" }, invite, 200, { next: guest });
const full = await call("state");
assert.equal(full.queue.length, 100);
const prior = rev;
await call("vote", { item: 2, on: true }, guest);
const voted = await call("state", { rev: prior });
assert.equal(voted.delta, "vote");
assert.equal(voted.voted, false);
await call("state", { rev }, guest, 200, { ip: "removed" });
measure = false;
await call("kick", { member: 2 });
await call("state", { rev }, guest, 403, { ip: "removed" });
assert.equal((await call("state", { rev: prior })).wire, 2);
await call("state", { junk: "a".repeat(50000) }, host, 413);
await call("state", {}, host, 404, { id: uuid() });
for (let item = 1; item <= 27; item++) await call("next", { item });
assert.equal((await call("state")).played.rows.length, 25);
assert.equal((await call("history", { rev, start: 25 })).rows.length, 1);
await call("history", { rev: rev - 1, start: 25 }, host, 409);
const before = rev;
await call("cue", { position: 10, playing: true });
assert.equal((await call("state", { rev: before })).delta, "cue");
process.env.PB_SESSION_MANUAL = "true";
assert.equal((await call("state")).poll, 0);
delete process.env.PB_SESSION_MANUAL;
// Two independent module caches share a Firestore minute counter.
process.env.PB_SESSION_REQUESTS = "2";
// Avoid straddling a real minute rollover during the cross-instance assertion.
if (Date.now() % 60000 > 56000)
  await new Promise((resolve) => setTimeout(resolve, 4100));
const ip = "distributed";
await call("state", {}, host, 200, { ip });
await call("state", {}, host, 429, { ip, instance: B });
await call("state", {}, host, 200, { ip });
await call("state", {}, host, 429, { ip });
const ref = db.doc("temporarySessions/" + room);
const data = JSON.parse((await ref.get()).get("room"));
await call("state", {}, host, 200, { ip: "expire" });
await ref.update({ room: JSON.stringify({ ...data, expires: 0 }) });
await call("state", { rev }, host, 410, { ip: "expire" });
console.log(
  "PASS emulator distributed reservations, boundaries, delta, expiry, history, stale membership",
);
