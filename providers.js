import { get, write } from "./storage.js";
import { norm, track, art } from "./music.js";
const running = new Map();
let tail = Promise.resolve(),
  next = 0;
async function itunes(term, signal, refresh = false, cache = true) {
  const id = norm(term).slice(0, 180);
  if (!id) return [];
  const old = cache && (await get("recommendations", id));
  if (!refresh && old?.time > Date.now() - 86400000) return old.tracks;
  const flight = JSON.stringify([id, cache, refresh]);
  if (running.has(flight) && !running.get(flight).signal.aborted)
    return running.get(flight).job;
  const job = tail.then(async () => {
    if (signal.aborted) throw Error("Cancelled");
    await new Promise((r) => setTimeout(r, Math.max(0, next - Date.now())));
    if (signal.aborted) throw Error("Cancelled");
    next = Date.now() + 3100;
    const ctrl = new AbortController(),
      stop = () => ctrl.abort(),
      timer = setTimeout(stop, 9000);
    signal.addEventListener("abort", stop);
    try {
      const r = await fetch("/.netlify/functions/itunes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ song: id, limit: 100 }),
        signal: ctrl.signal,
      });
      if (!r.ok) throw Error("Search unavailable");
      const { results } = await r.json(),
        tracks = [];
      for (const x of results.slice(0, 100)) {
        try {
          if (x.trackId && x.artistName && x.trackName)
            tracks.push(
              track({
                title: x.trackName,
                album: x.collectionName,
                year: Number(x.releaseDate?.slice(0, 4)) || null,
                artist: x.artistName,
                genre: x.primaryGenreName,
                image: art(x.artworkUrl100),
                duration: Math.round((x.trackTimeMillis || 0) / 1000),
                apple: String(x.trackId),
              }),
            );
        } catch {}
      }
      if (cache && !signal.aborted && tracks.length)
        await write([
          ["recommendations", { id, time: Date.now(), tracks }],
        ]).catch(() => {});
      return tracks;
    } catch (e) {
      if (
        !refresh &&
        old &&
        old.time > Date.now() - 7 * 86400000 &&
        !signal.aborted
      )
        return old.tracks;
      throw e;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
    }
  });
  tail = job.catch(() => {});
  running.set(flight, { job, signal });
  try {
    return await job;
  } finally {
    if (running.get(flight)?.job === job) running.delete(flight);
  }
}
// iTunes keeps its existing persistent cache and serial request pacing.
export function candidates(providers) {
  const memo = new Map();
  return async (term, signal, refresh = false, cache = true) => {
    const results = await Promise.allSettled(
      providers.map(async (provider) => {
        const id = JSON.stringify([provider.name, norm(term)]);
        const hit = memo.get(id);
        signal.throwIfAborted();
        if (cache && !refresh && hit?.until > Date.now()) return hit.rows;
        const stop = AbortSignal.any([
          signal,
          AbortSignal.timeout(provider.timeout ?? 15000),
        ]);
        const rows = await Promise.race([
          provider.search(term, stop, refresh, cache),
          new Promise((_, reject) =>
            stop.addEventListener("abort", () => reject(stop.reason), {
              once: true,
            }),
          ),
        ]);
        stop.throwIfAborted();
        const valid = rows.map(track);
        if (cache && provider.ttl && valid.length) {
          if (memo.size >= 100) memo.delete(memo.keys().next().value);
          memo.set(id, { rows: valid, until: Date.now() + provider.ttl });
        }
        return valid;
      }),
    );
    signal.throwIfAborted();
    const out = new Map();
    for (const result of results)
      if (result.status === "fulfilled")
        for (const t of result.value) out.set(t.canonicalId, t);
    if (results.every((r) => r.status === "rejected"))
      throw Error("Search unavailable");
    return [...out.values()];
  };
}
export const search = candidates([
  { name: "itunes", search: itunes, timeout: 30000 },
]);
