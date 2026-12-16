import { digest } from "./catalog.mjs";
const day = 86400000;
export const version = "cosine-1";
export function pairs(ids) {
  const a = [...new Set(ids)].sort();
  if (a.length > 24) throw Error("Observation too large");
  // A stable shuffled ring gives every track up to six partners.
  if (a.length > 7) {
    const seed = digest(a),
      order = new Map(a.map((id) => [id, digest([seed, id])]));
    a.sort((x, y) => order.get(x).localeCompare(order.get(y)));
  }
  const out = [];
  for (let i = 0; i < a.length; i++)
    for (let j = 1; j <= (a.length > 7 ? 3 : a.length - i - 1); j++)
      out.push([a[i], a[(i + j) % a.length]].sort());
  return out;
}
export function build(rows, now, { minimum = 3, prior = 5, top = 50 } = {}) {
  const nodes = new Map(),
    edges = new Map(),
    lists = new Map(),
    seen = new Set(),
    variants = new Set();
  let processed = 0;
  for (const { ids, time, labels } of [...rows].sort(
    (a, b) => a.time - b.time || (a.id || "").localeCompare(b.id || ""),
  )) {
    const unique = [...new Set(ids)].sort(),
      key = JSON.stringify(unique);
    if (seen.has(key) || !unique.length) continue;
    if (unique.length > 24) throw Error("Observation too large");
    // The ingestion locks cover larger sets. Also suppress one-track variations of short playlists.
    const signatures =
      unique.length < 3
        ? []
        : unique.map((_, i) =>
            JSON.stringify(unique.filter((_, j) => j !== i)),
          );
    if (
      variants.has(key) ||
      signatures.some((k) => seen.has(k) || variants.has(k))
    )
      continue;
    for (const signature of signatures) variants.add(signature);
    seen.add(key);
    const weight =
      2 ** (-Math.max(0, now - time) / (14 * day)) /
      Math.max(1, unique.length - 1);
    for (const id of unique) {
      const n = nodes.get(id) || { count: 0, mass: 0 };
      n.count++;
      n.mass += weight;
      nodes.set(id, n);
    }
    for (const [a, b] of pairs(unique)) {
      processed++;
      const k = JSON.stringify([a, b]),
        edge = edges.get(k) || {
          a,
          b,
          count: 0,
          mass: 0,
          recent: 0,
          categories: {},
        };
      edge.mass += weight;
      edge.count++;
      if (now - time <= 7 * day) edge.recent++;
      for (const id of new Set(labels.map((l) => l.id)))
        edge.categories[id] = (edge.categories[id] || 0) + 1;
      edges.set(k, edge);
    }
  }
  for (const e of edges.values()) {
    if (e.count < minimum) continue;
    const { a, b, mass, count, recent } = e;
    const strength = mass / Math.sqrt(nodes.get(a).mass * nodes.get(b).mass),
      confidence = count / (count + prior);
    const categories = Object.keys(e.categories).filter(
      (k) => e.categories[k] >= minimum,
    );
    for (const [from, id] of [
      [a, b],
      [b, a],
    ]) {
      const list = lists.get(from) || [];
      list.push({
        id,
        count,
        recent,
        source: "eligible-community-sets",
        weightedEvidence: mass,
        appearances: nodes.get(from).count,
        strength,
        confidence,
        categories,
        popularity: nodes.get(id).count,
        score: strength * confidence,
      });
      lists.set(from, list);
    }
  }
  for (const list of lists.values()) {
    list.sort((x, y) => y.score - x.score || x.id.localeCompare(y.id));
    list.splice(top);
  }
  const counts = [...nodes.values()]
    .map((n) => n.count)
    .filter((n) => n >= minimum)
    .sort((a, b) => a - b);
  return {
    lists,
    processed,
    observations: seen.size,
    median: counts[Math.floor(counts.length / 2)] || 0,
  };
}
