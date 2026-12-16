import assert from "node:assert/strict";
import { combine, sequence, songId, sample } from "../graph-client.js";
import { candidate } from "../netlify/lib/catalog.mjs";
import { rank, profile, key } from "../music.js";
const t = { title: "Seed", artist: "Act", version: "", featured: [] };
assert.equal(await songId(t), candidate(t).alias);
assert.notEqual(
  await songId(t),
  await songId({ ...t, recordingVersion: "live" }),
);
const seed = [t],
  p = profile(seed, [], [], [], {});
const e = {
  title: "Neighbor",
  artist: "New",
  id: "a",
  count: 4,
  strength: 0.8,
  confidence: 0.44,
  score: 0.352,
  popularity: 5,
  categories: ["sad"],
  recent: 3,
};
const data = { groups: [{ seed: t, rows: [e] }, { rows: [e] }] };
const pool = combine(data, { category: "sad" }, p, new Set());
assert.equal(pool.length, 1);
assert.equal(rank(pool, p, seed, {})[0].t.title, "Neighbor");
assert.equal(rank(pool, p, seed, { hidden: ["new"] }).length, 0);
assert.equal(rank(pool, p, seed, { disliked: [key(e)] }).length, 0);
assert.equal(
  combine(data, { style: "Hidden gems" }, p, new Set([key(e)])).length,
  0,
);
assert.equal(combine({ groups: [] }, {}, p, new Set()).length, 0);
assert.equal(sample(Array(10).fill(t)).length, 4);
assert.equal(sequence([t, t, e], data.groups, p)[1], e);
console.log(
  "PASS local hybrid, version, feedback, sparse, novelty, transitions, seed bound",
);
