import { key, norm, rank, unique, track } from "./music.js";
import { summary, aura } from "./dna.js";
import { categories } from "./classification.js";
import { starters } from "./mood-starters.js";
import { accepts } from "./mood.js";
import { allowed } from "./discovery.js";
export const periods = ["7", "30", "90", "month", "year", "all"],
  limit = 32768;
const check = (b) => {
  if (!b) throw Error("Invalid or oversized Match Profile");
};
const fields = (x, names) =>
  check(
    x &&
      Object.getPrototypeOf(x) === Object.prototype &&
      Object.keys(x).every((k) => names.includes(k)),
  );
const safe = (s) =>
  typeof s === "string" &&
  s.length <= 96 &&
  s === s.trim() &&
  !/[<>@:/\\]|\d{1,3}(?:\.\d{1,3}){3}/u.test(s.normalize("NFKC")) &&
  /[\p{L}\p{N}]/u.test(s) &&
  !/[\p{C}<>@:/\\]|www\.|\w\.\w{2,}\b|^(?:__proto__|prototype|constructor|unknown|various artists|n\/a)$/iu.test(
    s,
  );
const unit = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
const dimensions = {
  songs: 4,
  artists: 3,
  genres: 2,
  languages: 1,
  categories: 1,
  behavior: 1,
};
const dist = ["genres", "languages", "categories"];
export function validate(p) {
  fields(p, ["v", "period", "palette", ...Object.keys(dimensions)]);
  if (p.v !== 1) throw Error("Unsupported Match Profile version");
  check([...periods, "library", "selected"].includes(p.period));
  let count = 0;
  for (const k of ["songs", "artists", ...dist]) {
    if (!(k in p)) continue;
    const a = p[k],
      ids = new Set();
    check(
      Array.isArray(a) && a.length > 0 && a.length <= (k === "songs" ? 20 : 12),
    );
    let sum = 0;
    for (const x of a) {
      let id;
      if (k === "songs") {
        fields(x, ["title", "artist", "recordingVersion", "isrc"]);
        check(
          safe(x.title) &&
            safe(x.artist) &&
            (!("recordingVersion" in x) || safe(x.recordingVersion)) &&
            (!("isrc" in x) ||
              (typeof x.isrc === "string" &&
                /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(x.isrc))),
        );
        id = key(x);
      } else if (k === "artists") {
        check(safe(x));
        id = norm(x);
      } else {
        check(
          Array.isArray(x) &&
            x.length === 2 &&
            safe(x[0]) &&
            x[0].length <= 32 &&
            unit(x[1]) &&
            x[1] > 0 &&
            (k !== "categories" || categories.includes(x[0])),
        );
        id = norm(x[0]);
        sum += x[1];
      }
      check(!ids.has(id));
      ids.add(id);
    }
    if (dist.includes(k)) check(Math.abs(sum - 1) < 1e-8);
    count++;
  }
  check(count);
  if ("behavior" in p)
    check(
      periods.includes(p.period) &&
        Array.isArray(p.behavior) &&
        p.behavior.length === 3 &&
        p.behavior.every(unit),
    );
  if ("palette" in p)
    check(
      periods.includes(p.period) &&
        Array.isArray(p.palette) &&
        p.palette.length === 3 &&
        p.palette.every((x) => Number.isInteger(x) && x >= 0 && x < 360),
    );
  check(new TextEncoder().encode(JSON.stringify(p)).length <= limit);
  return p;
}
export function parse(bytes) {
  check(bytes instanceof Uint8Array && bytes.length <= limit);
  return validate(
    JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
  );
}
export function encode(p) {
  const s = btoa(
    String.fromCharCode(
      ...new TextEncoder().encode(JSON.stringify(validate(p))),
    ),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return "#match1=" + s;
}
export function decode(h) {
  check(h.length <= 1800 && /^#match1=[\w-]+$/.test(h));
  return parse(
    Uint8Array.from(
      atob(h.slice(8).replaceAll("-", "+").replaceAll("_", "/")),
      (c) => c.charCodeAt(0),
    ),
  );
}
function distribution(rows) {
  const m = new Map();
  for (const [s, n] of rows)
    if (safe(s) && s.length <= 32) {
      const id = norm(s),
        item = m.get(id) || [s, 0];
      item[1] += n;
      m.set(id, item);
    }
  const a = [...m.values()].sort((a, b) => b[1] - a[1]).slice(0, 12),
    sum = a.reduce((v, x) => v + x[1], 0);
  return a.map(([s, n]) => [s, n / sum]);
}
export function project(period, options, tracks = [], stats, selected = []) {
  const p = { v: 1, period },
    ts = stats ? stats.tracks.map((x) => x.value) : unique(tracks);
  for (const [k, field] of [
    ["languages", "language"],
    ["genres", "genre"],
    ["categories"],
  ]) {
    if (!options[k]) continue;
    const rows = stats
      ? (stats[field ? k : "tags"] || []).map((x) => [x.label, x.count])
      : field
        ? ts.map((t) => [t[field], 1])
        : selected.map((x) => [x, 1]);
    const a = distribution(
      rows.filter(([s]) => field || categories.includes(s)),
    );
    if (a.length) p[k] = a;
  }
  if (options.artists) {
    const a = (
      stats ? stats.artists.map((x) => x.label) : ts.map((t) => t.artist)
    ).filter(safe);
    const names = [...new Map(a.map((s) => [norm(s), s])).values()].slice(
      0,
      12,
    );
    if (names.length) p.artists = names;
  }
  if (options.songs && options.artists) {
    const songs = ts
      .filter(
        (t) =>
          safe(t.title) &&
          safe(t.artist) &&
          (!t.recordingVersion || safe(t.recordingVersion)),
      )
      .slice(0, 20)
      .map(({ title, artist, recordingVersion, isrc }) => ({
        title,
        artist,
        ...(recordingVersion && { recordingVersion }),
        ...(isrc && { isrc }),
      }));
    if (songs.length) p.songs = songs;
  }
  if (stats && stats.n >= 3) {
    const s = summary(stats);
    if (options.behavior && s.artistDiversity !== null)
      p.behavior = [s.artistDiversity, s.firstObserved, 1 - s.songDiversity];
    if (options.palette)
      p.palette = aura(stats).colors.map((x) =>
        Number(x.split("(")[1].split(" ")[0]),
      );
  }
  return validate(p);
}
export const ids = (p, k) =>
  (p[k] || []).map((x) =>
    k === "songs" ? key(x) : norm(Array.isArray(x) ? x[0] : x),
  );
export function compare(a, b) {
  const parts = [],
    same = a.period === b.period;
  let weight = 0,
    total = 0,
    strong = false;
  for (const [k, w] of Object.entries(dimensions)) {
    if (!a[k] || !b[k] || (k === "behavior" && !same)) continue;
    let value;
    if (k === "behavior")
      value = 1 - a[k].reduce((n, x, i) => n + Math.abs(x - b[k][i]), 0) / 3;
    else {
      const x = ids(a, k),
        y = ids(b, k),
        shared = x.filter((s) => y.includes(s)).sort();
      if (dist.includes(k))
        value = shared.reduce(
          (n, s) => n + Math.min(a[k][x.indexOf(s)][1], b[k][y.indexOf(s)][1]),
          0,
        );
      else {
        value = shared.length / (x.length + y.length - shared.length);
        strong ||= Math.min(x.length, y.length) >= 3;
      }
    }
    parts.push([k, Math.round(value * 100), w]);
    weight += w;
    total += value * w;
  }
  return {
    parts,
    coverage: Math.round((weight / 12) * 100),
    score:
      same && strong && weight >= 6 ? Math.round((total * 100) / weight) : null,
  };
}
export function common(ps, k) {
  return (ps[0][k] || []).filter((_, i) =>
    ps.every((p) => ids(p, k).includes(ids(ps[0], k)[i])),
  );
}
export function signature(p) {
  return JSON.stringify([
    p.period,
    ...Object.keys(dimensions).map((k) =>
      k === "behavior"
        ? p[k]
        : dist.includes(k)
          ? p[k]?.map(([s, v]) => [norm(s), v]).sort()
          : ids(p, k).sort(),
    ),
    p.palette,
  ]);
}
export function mix(
  ps,
  local,
  prefs,
  {
    mode = "Balanced",
    size = 12,
    artist = "",
    language = "",
    category = "",
    avoid = [],
    locks = [],
    blocked = [],
    intensity = 2,
    offset = 0,
  } = {},
) {
  const editorial = starters(),
    meta = new Map(editorial.map((r) => [key(r.t), r]));
  const library = new Set(local.map(key)),
    seen = new Set(blocked);
  const songs = ps.map((p) => ids(p, "songs")),
    seeds = songs.flat();
  const disclosed = ps.flatMap((p) => (p.songs || []).map(track));
  const wanted = new Set(seeds);
  // Bound the quadratic diversity pass in music.rank while keeping local seed metadata.
  const pool = unique([
    ...local.filter((t) => wanted.has(key(t))),
    ...local.slice(0, 300),
    ...editorial.map((r) => r.t),
    ...disclosed,
  ]).filter((t) => {
    const r = meta.get(key(t)) || { t };
    return (
      (!artist || norm(t.artist) === norm(artist)) &&
      !seen.has(key(t)) &&
      allowed(t, prefs) &&
      (!language || norm(t.language || "") === norm(language)) &&
      (!category || r.tags?.includes(category)) &&
      accepts(
        { ...r, t },
        { negative: [], avoid, versions: [], songs: [] },
        prefs,
      )
    );
  });
  const byKey = new Map(pool.map((t) => [key(t), t]));
  const queues = ps.map((p, i) => {
    const weights = (k, n) => new Map(ids(p, k).map((s) => [s, n]));
    const model = {
      artists: weights("artists", 5),
      languages: weights("languages", 1),
      genres: weights("genres", 3),
    };
    const candidates = pool.map((t) => ({
      genre: "",
      language: "",
      ...t,
      graphBonus:
        (songs[i].includes(key(t)) ? 12 : 0) +
        (meta
          .get(key(t))
          ?.tags.some((s) => ids(p, "categories").includes(norm(s)))
          ? 4
          : 0),
    }));
    return rank(candidates, model, [], prefs).map(({ t }) => byKey.get(key(t)));
  });
  const sets = queues.map((q) => new Set(q.map(key)));
  const out = [],
    used = new Set();
  function add(t) {
    out.push(t);
    seen.add(key(t));
    used.add(norm(t.artist));
  }
  for (const t of locks)
    if (
      out.length < size &&
      pool.some((x) => key(x) === key(t)) &&
      !seen.has(key(t))
    )
      add(t);
  for (const q of queues) {
    const eligible = q.filter((t) =>
      mode === "Shared recordings"
        ? songs.every((s) => s.includes(key(t)))
        : mode === "Common Ground"
          ? sets.every((s) => s.has(key(t)))
          : mode === "Taste Swap"
            ? seeds.includes(key(t)) && !library.has(key(t))
            : mode !== "Discovery" || !library.has(key(t)),
    );
    q.length = 0;
    const priority = (t) =>
      mode === "Discovery"
        ? seeds.includes(key(t))
          ? 1
          : intensity
        : mode === "Common Ground" && songs.every((s) => s.includes(key(t)))
          ? 4
          : 0;
    eligible.sort((a, b) => priority(b) - priority(a));
    const n = offset % eligible.length;
    q.push(...eligible.slice(n), ...eligible.slice(0, n));
  }
  while (out.length < size) {
    const before = out.length;
    for (const q of queues) {
      const available = q.filter((t) => !seen.has(key(t)));
      const t =
        available.find((t) => !used.has(norm(t.artist))) || available[0];
      if (t) add(t);
      if (out.length === size) break;
    }
    if (before === out.length) break;
  }
  return out;
}
