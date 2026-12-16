import { build, pairs } from "../netlify/lib/relationships.mjs";
import { rank, profile } from "../music.js";
import { combine } from "../graph-client.js";
import assert from "node:assert/strict";
const song = (n) => ({
  id: String(n),
  title: "Track " + n,
  artist: "Artist " + Math.floor(n / 2),
  genre: "",
  language: "",
  version: "",
});
const set = (ids) => ({ ids: ids.map(String), time: 0, labels: [] });
for (const n of [1000, 10000, 100000]) {
  const rows = [];
  for (let i = 0; i < n; i += 10)
    for (let j = 4; j < 10; j += 2)
      rows.push(set([i, i + 1, i + 2, i + 3, i + j, i + j + 1]));
  const start = performance.now();
  const graph = build(rows, 0);
  const ms = performance.now() - start;
  console.log({
    n,
    ms,
    setsPerSecond: Math.round((rows.length * 1000) / ms),
    pairs: graph.processed,
    covered: graph.lists.size,
    bytes: Buffer.byteLength(JSON.stringify([...graph.lists])),
    peakRSSKiB: process.resourceUsage().maxRSS,
  });
  if (n !== 1000) continue;
  const catalog = Array.from({ length: n }, (_, i) => song(i));
  const counts = new Map();
  for (const r of rows)
    for (const id of r.ids) counts.set(id, (counts.get(id) || 0) + 1);
  const popular = [...catalog].sort(
    (a, b) => counts.get(b.id) - counts.get(a.id),
  );
  const stats = {};
  for (let i = 0; i < n; i += 10) {
    const seed = catalog[i],
      p = profile([seed], [], [], [], {});
    // Test pair never appears as an entire training set. The target also occurs in training contexts.
    const target = catalog[i + 2].title;
    assert(!rows.some((r) => r.ids.length === 2));
    const start = performance.now();
    const neighbors = graph.lists
      .get(seed.id)
      .map((e) => ({ ...catalog[e.id], ...e }));
    const candidates = combine(
      { groups: [{ rows: neighbors }] },
      {},
      p,
      new Set(),
    );
    const local = (pool) => rank(pool, p, [seed], {}).map((r) => r.t);
    const hybrid = local([...candidates, ...catalog]);
    const latency = performance.now() - start;
    for (const [name, list] of Object.entries({
      popular,
      artist: catalog.filter((t) => t.artist === seed.artist),
      local: local(catalog),
      graph: neighbors,
      hybrid,
    })) {
      const top = list.filter((t) => t.title !== seed.title).slice(0, 3);
      const s = (stats[name] ??= {
        hits: 0,
        rr: 0,
        ndcg: 0,
        coverage: new Set(),
        artists: 0,
        latency: 0,
        pop: 0,
        total: 0,
      });
      const pos = top.findIndex((t) => t.title === target);
      if (pos >= 0) {
        s.hits++;
        s.rr += 1 / (1 + pos);
        s.ndcg += 1 / Math.log2(2 + pos);
      }
      for (const t of top) {
        s.coverage.add(t.title);
        s.pop += counts.get(t.title.split(" ")[1]);
        s.total++;
      }
      s.artists += new Set(top.map((t) => t.artist)).size;
      s.latency += latency;
    }
  }
  for (const [name, s] of Object.entries(stats))
    console.log(
      name,
      [
        s.hits / 300,
        s.hits / 100,
        s.rr / 100,
        s.ndcg / 100,
        s.coverage.size / n,
        s.artists / 100,
        s.pop / s.total,
      ],
      name === "hybrid" ? s.latency / 100 : "",
    );
}
const start = performance.now();
for (let i = 0; i < 1000; i++)
  pairs(Array.from({ length: 24 }, (_, j) => String(i * 24 + j)));
console.log(
  "1000 dense samples ms",
  performance.now() - start,
  process.version,
  process.platform,
  process.arch,
);
