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
const { drain, applyJob, rebuild, model, evidence, scores } =
  await import("../netlify/lib/aggregate.mjs");
const { day } = await import("../netlify/lib/intelligence.mjs");
const common = db.doc("songCategoryStats/" + candidate(song(0)).alias);
const [a, c] = await Promise.all([applyJob(db, row.id), applyJob(db, row.id)]);
assert.equal(+a + +c, 1);
const readDays = async () => (await common.get()).data().days;
const evidenceNow = async () => evidence(await readDays(), Date.now(), model());
assert.equal(
  scores(await evidenceNow(), { labels: {}, total: 1 }, model())[0].eligible,
  false,
);
const startWorker = performance.now();
const batch = await drain(db);
assert.equal(batch.processed, 2);
assert.equal((await drain(db)).processed, 0);
console.log("Worker ms", performance.now() - startWorker);
const more = await call("contribute", payload([0, 3]));
assert.equal(more[0], 201);
await db
  .doc("aggregationJobs/" + more[1].id)
  .update({ state: "failed", attempts: 3 });
assert.equal((await drain(db, 10, true)).processed, 1);
const sample = await evidenceNow();
assert.equal(sample.labels.sad.count, 3);
const score = (global) =>
  scores(
    sample,
    { total: 20, labels: { sad: { weighted: global } } },
    model(),
  )[0];
assert(score(2).eligible && score(2).strength > score(16).strength);
assert.equal(score(2).confidence, score(16).confidence);
const beforeRebuild = await readDays();
await rebuild(db);
assert.deepEqual(await readDays(), beforeRebuild);
console.log(
  "PASS sparse evidence, atomic worker race, failed job retry, baseline correction and rebuild",
);
const { publishRankings } = await import("../netlify/lib/rankings.mjs");
assert.deepEqual(
  (await call("mood", null, key(), { category: "sad" }))[1].rows,
  [],
);
await publishRankings(db);
const queryStart = performance.now();
const list = (await call("mood", null, key(), { category: "sad" }))[1];
assert.equal(list.rows.length, 1);
assert.equal(list.rows[0].title, "Demo 0");
assert.equal(
  (await call("activity", null, key(), { category: "sad" }))[0],
  400,
);
assert.equal(
  (await call("songs", null, key(), { language: "hi" }))[1].rows.length,
  0,
);
console.log("PASS filtered ranking queries ms", performance.now() - queryStart);
const withdrawalStart = performance.now();
for (let i = 0; i < 2; i++)
  assert.equal((await call("withdraw", { id: row.id }, token))[0], 200);
await drain(db);
assert.equal((await evidenceNow()).labels.sad.count, 2);
assert.equal(
  (await call("mood", null, key(), { category: "sad" }))[1].stale,
  true,
);
await publishRankings(db);
assert.equal(
  (await call("mood", null, key(), { category: "sad" }))[1].rows.length,
  0,
);
assert.equal((await db.doc("contributions/" + row.id).get()).exists, false);
console.log(
  "PASS idempotent withdrawal and correction ms",
  performance.now() - withdrawalStart,
);

await call("contribute", payload([0, 4]), key());
await drain(db);
await publishRankings(db);
ip = "graph-test";
await (
  await import("./graph.mjs")
).testGraph({ db, call, payload, key, drain, candidate, song, cfg });
await db.terminate();
