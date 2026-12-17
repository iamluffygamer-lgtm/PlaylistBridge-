import assert from "node:assert/strict";
import {
  calendar,
  choose,
  taste,
  continuation,
  clusters,
  seeds,
} from "../discovery.js";
import { key } from "../music.js";
process.env.TZ = "Asia/Kolkata";
const midnight = Date.parse("2026-01-04T18:30Z");
assert.equal(calendar(midnight - 1), "2026-01-04");
assert.equal(calendar(midnight, true), "2026-01-05");
assert.equal(calendar(midnight - 1, true), "2025-12-29");
process.env.TZ = "America/New_York";
assert.equal(calendar(midnight), "2026-01-04");
assert.equal(calendar(Date.parse("2026-03-08T08:00Z"), true), "2026-03-02");
process.env.TZ = "Asia/Kolkata";
assert.equal(calendar(midnight), "2026-01-05");
const pool = Array.from({ length: 100 }, (_, i) => ({
  artist: "credit " + (i % 10),
  title: "track " + i,
  genre: i % 2 ? "Rock" : "Pop",
  language: "en",
}));
const p = {
  hidden: ["credit 0"],
  disliked: [key(pool[1])],
  continueRadio: true,
};
const cold = taste([], [], [], {});
assert.equal(cold.personal, false);
assert.equal(seeds(cold, "2026-01-05").length, 1);
assert.deepEqual(clusters(pool.slice(0, 2)), []);
const h = [{ track: pool[2], time: Date.now() }];
const ctx = taste([], [], h, p);
assert(
  ctx.model.artists.get("credit 2") >
    taste([], [], h, p, true).model.artists.get("credit 2"),
);
assert.equal(taste([], pool, h, { off: true }).local.length, 0);
const start = performance.now();
const select = (history) =>
  choose(pool.concat(pool), ctx, p, history, "2026-01-05", 20);
const daily = select([]);
console.log("100 unique / 20 selected ms", performance.now() - start);
assert.deepEqual(select([]), daily);
assert.equal(new Set(daily.tracks.map(key)).size, 20);
assert.equal(new Set(daily.tracks.map((t) => t.artist)).size, 9);
assert(!daily.tracks.some((t) => t.artist === "credit 0" || t === pool[1]));
assert(!select([daily]).tracks.some((t) => daily.tracks.includes(t)));
assert(clusters(daily.tracks).length >= 2);
let requests = 0;
const station = continuation(
  pool.slice(0, 5),
  () => p,
  async () => {
    requests++;
    return pool;
  },
);
const queue = pool.slice(0, 7);
for (let i = 0; i < 2; i++) {
  const batch = await station.next(queue);
  assert.equal(batch.length, 10);
  queue.push(...batch);
  assert.equal(new Set(queue.map(key)).size, queue.length);
}
assert.equal(requests, 1);
console.log("radio requests for 2 batches", requests);
const delayed = continuation(
  pool,
  () => p,
  async () => pool,
);
const pending = delayed.next([]);
delayed.cancel();
assert.deepEqual(await pending, []);
p.private = true;
assert.deepEqual(await station.next([]), []);
p.private = false;
let errors = 0;
const fail = continuation(
  pool,
  () => p,
  async () => {
    errors++;
    throw Error();
  },
);
await fail.next([]);
await fail.next([]);
assert.equal(errors, 1);
console.log(
  "PASS calendar, DST, profiles, diversity, feedback, repeat avoidance, radio bounds, cancellation, failure and privacy",
);
