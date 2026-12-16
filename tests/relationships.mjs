import assert from "node:assert/strict";
import { build, pairs } from "../netlify/lib/relationships.mjs";
for (let n = 1; n <= 24; n++) {
  const ids = Array.from({ length: n }, (_, i) => String(i));
  const p = pairs(ids);
  assert.equal(
    new Set(p.map(JSON.stringify)).size,
    Math.min((n * (n - 1)) / 2, 3 * n),
  );
  assert.deepEqual(p, pairs([...ids.reverse(), ids[0]]));
}
assert.throws(() =>
  pairs(
    Array(25)
      .fill(0)
      .map((_, i) => i),
  ),
);
const rows = [1, 2, 3].map((i) => ({
  time: 1,
  ids: ["a", "b", "c", String(i), "extra" + i],
  labels: [{ id: "sad" }],
}));
assert.equal(build([...rows.slice(1), rows[1]], 1).lists.size, 0);
const g = build([...rows, { time: 1, ids: ["c", "d"], labels: [] }], 1);
const [b, c] = g.lists.get("a");
assert.equal(b.id, "b");
assert.equal(b.confidence, 3 / 8);
assert.ok(Math.abs(c.strength - Math.sqrt(3 / 7)) < 1e-9);
assert.deepEqual(b.categories, ["sad"]);
assert.equal(build(rows, 1, { top: 1 }).lists.get("a").length, 1);
console.log(
  "PASS sampling, deduplication, size weighting, cosine, confidence, category and top K",
);

assert.equal(
  build(
    rows.map((r) => ({ ...r, ids: r.ids.slice(0, 4) })),
    1,
  ).observations,
  1,
);

const dense = Array.from({ length: 60 }, (_, n) =>
  [0, 1, 2].map((i) => ({
    time: 0,
    ids: ["hub", "song" + n, "x" + n + "-" + i, "y" + n + "-" + i],
    labels: [],
  })),
).flat();
for (const top of [10, 25, 50]) {
  const neighborhood = build(dense, 1, { top }).lists.get("hub");
  assert.equal(neighborhood.length, top);
  assert.deepEqual(
    neighborhood,
    build([...dense].reverse(), 1, { top }).lists.get("hub"),
  );
}
console.log("PASS dense hub top 10/25/50 and popularity skew");
