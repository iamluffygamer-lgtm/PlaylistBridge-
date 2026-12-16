import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { handler } from "../netlify/functions/cloud.mjs";
import { configuration, database } from "../netlify/lib/environment.mjs";
import { digest, candidate } from "../netlify/lib/catalog.mjs";
const cfg = configuration();
assert(cfg.local);
const db = database(cfg);
const key = () => randomBytes(32).toString("base64url");
const song = (n) => ({
  title: "Demo " + n,
  artist: "Act " + n,
  version: "",
  featured: [],
});
const payload = (numbers, category = "sad") => {
  const tracks = numbers.map(song);
  return {
    schema: 2,
    consent: true,
    notice: 2,
    classifier: 2,
    operation: randomUUID(),
    revision: 0,
    action: "once",
    tracks,
    labels: [{ id: category, source: "selected", confidence: 1 }],
    fingerprint: digest(
      tracks
        .map((t) => JSON.stringify([t.title, t.artist, t.version, t.featured]))
        .sort(),
    ),
  };
};
let ip = "test";
async function call(op, b, token = key(), q = {}) {
  const response = await handler({
    path: "/api/intelligence/" + op,
    httpMethod: b ? "POST" : "GET",
    headers: {
      origin: cfg.origin,
      "content-type": "application/json",
      "x-nf-client-connection-ip": ip,
      authorization: "Bearer " + token,
      "idempotency-key": b?.operation,
    },
    body: b ? JSON.stringify(b) : "",
    queryStringParameters: q,
  });
  assert(!response.body.includes(token));
  const json = JSON.parse(response.body);
  return [response.statusCode, json.data || json.error];
}
const b = payload([0, 1]),
  token = key();
process.env.PB_INTEL_INGEST = "false";
assert.equal((await call("contribute", b))[0], 503);
process.env.PB_INTEL_INGEST = "true";
for (const bad of [
  { consent: false },
  { notice: 1 },
  { title: "private" },
  { history: [] },
  { tracks: [{ ...song(0), videoId: "12345678901" }] },
  { labels: [{ id: "unknown", confidence: 1, source: "selected" }] },
  { fingerprint: "x" },
  { tracks: Array(25).fill(song(0)) },
])
  assert.equal((await call("contribute", { ...b, ...bad }))[0], 400);
assert.equal(
  (await call("contribute", { ...b, name: "a".repeat(26000) }))[0],
  413,
);
const begin = performance.now();
const [status, row] = await call("contribute", b, token);
assert.equal(status, 201);
console.log("Acceptance ms", performance.now() - begin);
assert.deepEqual(await call("contribute", b, token), [200, row]);
assert.equal((await call("contribute", payload([1, 0])))[1], "DUPLICATE");
assert.equal((await call("withdraw", { id: row.id }))[0], 403);
ip = "race";
const race = await Promise.all(
  [2, 2].map((n) => call("contribute", payload([0, n]))),
);
assert.deepEqual(race.map((x) => x[0]).sort(), [201, 409]);
assert.equal((await db.collection("songs").get()).size, 3);
assert.equal((await db.collection("contributions").get()).size, 2);
assert.equal((await call("contribute", payload([10, 11, 12, 13, 14])))[0], 201);
assert.equal(
  (await call("contribute", payload([10, 11, 12, 13, 15])))[1],
  "DUPLICATE",
);
ip = "quota";
process.env.PB_INTEL_DAILY = "1";
await db
  .doc("cloudBudget/intel-" + Math.floor(Date.now() / 86400000) + "-0")
  .set({ count: 1 });
assert.equal((await call("contribute", payload([99])))[1], "DAILY_LIMIT");
process.env.PB_INTEL_DAILY = "1000";
for (let i = 0; i < 14; i++) await call("contribute", {});
assert.equal((await call("contribute", {}))[1], "RATE_LIMIT");
ip = "worker";
console.log(
  "PASS ingestion, idempotency, concurrency, near duplicates, consent, validation, budget, throttle",
);
await db.terminate();
