import { identity, norm } from "./identity.js";
import { track, key } from "./music.js";
const digests = new Map();
export async function songId(t) {
  const facts = identity({
    title: t.title,
    artist: t.artist,
    recordingVersion: t.recordingVersion || "",
    featured: t.featured || [],
  });
  const id = facts.canonicalId;
  if (digests.has(id)) return digests.get(id);
  if (digests.size >= 256) digests.delete(digests.keys().next().value);
  const job = crypto.subtle
    .digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(["facts-v1", id])),
    )
    .then((bytes) =>
      Array.from(new Uint8Array(bytes), (v) =>
        v.toString(16).padStart(2, "0"),
      ).join(""),
    );
  digests.set(id, job);
  try {
    return await job;
  } finally {
    if (digests.get(id) === job) digests.delete(id);
  }
}
export async function request(path, signal, body) {
  const response = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.any([signal, AbortSignal.timeout(4500)]),
    ...(body
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!response.ok) throw Error("Community graph unavailable");
  return (await response.json()).data;
}
export function sample(seed) {
  const picks = [],
    artists = new Set();
  for (const t of seed) {
    if (!t.artist || artists.has(norm(t.artist))) continue;
    picks.push(t);
    artists.add(norm(t.artist));
    if (picks.length === 4) break;
  }
  return picks.length === 1 && seed.length > 1 ? seed.slice(0, 4) : picks;
}
export async function community(seed, signal, options) {
  const ids = [...new Set(await Promise.all(sample(seed).map(songId)))];
  const filters = {
    limit: 50,
    confidence: options.confidence || 0,
    ...(options.category ? { category: options.category } : {}),
    ...(options.style === "Hidden gems" ? { gems: "1" } : {}),
  };
  if (!ids.length) return { state: "unknown", groups: [] };
  const result = await request("recommendations/extend", signal, {
    ids,
    ...filters,
  });
  if (!result.groups) return { ...result, groups: [] };
  const first = result.groups[0]?.seed;
  if (first && options.flags.artists) {
    const artists = await request(
      "graph/artists?" +
        new URLSearchParams({ id: first.artistId, ...filters }),
      signal,
    ).catch(() => null);
    result.related = new Set(artists?.rows.map((e) => e.id));
  }
  if (options.category && options.style !== "Hidden gems") {
    const mood = await request(
      "intelligence/songs?" +
        new URLSearchParams({ category: options.category }),
      signal,
    ).catch(() => null);
    result.mood = mood?.rows || [];
  }
  return result;
}
export const weights = {
  graph: 24,
  artist: 3,
  category: 4,
  recent: 1,
  explore: 5,
};
export function combine(data, options, profile, known, w = weights) {
  const map = new Map();
  for (const group of data.groups)
    for (const e of group.rows) {
      if (e.count < 3 || !e.strength) continue;
      const related = data.related?.has(e.artistId),
        context = e.categories.includes(options.category);
      const score =
        w.graph * e.score +
        (related ? w.artist : 0) +
        (context ? w.category : 0) +
        (w.recent * e.recent) / e.count;
      const entry = map.get(e.id) || {
        e,
        score: 0,
        reason:
          "Curated together" +
          (context ? " · " + options.category : "") +
          (related ? " · related artist credit" : ""),
      };
      entry.score += score;
      map.set(e.id, entry);
    }
  for (const e of data.mood || [])
    if (!map.has(e.id) && e.count >= 3)
      map.set(e.id, {
        e,
        reason: "Community category · " + options.category,
        score: w.category * e.confidence,
      });
  const result = [];
  for (const { e, score, reason } of map.values()) {
    const t = track({
      title: e.title,
      artist: e.artist,
      recordingVersion: e.version,
      featured: e.featured || [],
      language: e.language || "",
      provenance: "community",
    });
    if (options.language && norm(t.language) !== norm(options.language))
      continue;
    const unfamiliar = !profile.artists.has(norm(t.artist));
    let bonus = score;
    if (options.style === "Hidden gems") {
      if (known.has(key(t))) continue;
      bonus = score / Math.sqrt(e.popularity) + (unfamiliar ? 1 : 0);
    } else if (options.style === "Explore more" && unfamiliar)
      bonus += w.explore;
    else if (
      options.style === "Change direction" &&
      e.category === options.category
    )
      bonus += w.category;
    result.push({ ...t, graphBonus: bonus, graphReason: reason });
  }
  return result;
}
export function sequence(input, groups = [], profile) {
  const links = new Map(
    groups
      .filter((g) => g.seed)
      .map((g) => [key(g.seed), new Set(g.rows.map(key))]),
  );
  let cursor = 16;
  const remaining = input.slice(0, cursor),
    out = [];
  // Bound the greedy transition window even on very large playlists.
  while (remaining.length) {
    const last = out.at(-1);
    let best = 0,
      high = -Infinity;
    for (let i = 0; i < Math.min(16, remaining.length); i++) {
      const t = remaining[i],
        a = norm(t.artist);
      const score =
        (last && links.get(key(last))?.has(key(t)) ? 4 : 0) -
        (last && norm(last.artist) === a ? 8 : 0) +
        Math.tanh((profile?.artists.get(a) || 0) / 10);
      if (score > high) {
        best = i;
        high = score;
      }
    }
    out.push(remaining.splice(best, 1)[0]);
    if (cursor < input.length) remaining.push(input[cursor++]);
  }
  return out;
}
