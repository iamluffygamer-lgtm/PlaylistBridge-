import { key, norm } from "./music.js";
import { calendar } from "./discovery.js";
import { classify } from "./classification.js";

export const periods = {
  7: "Last 7 days",
  30: "Last 30 days",
  90: "Last 90 days",
  month: "This month",
  year: "This year",
  all: "All history",
  weekly: "Weekly Rewind",
  monthly: "Monthly Rewind",
  yearly: "Yearly Rewind",
};
export function bounds(kind, now) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const shift = (n, unit = "days") => {
    const x = new Date(d);
    if (unit === "days") x.setDate(x.getDate() + n);
    if (unit === "months") x.setMonth(x.getMonth() + n);
    if (unit === "years") x.setFullYear(x.getFullYear() + n);
    return +x;
  };
  if (kind === "all") return { start: 0, end: shift(1), previous: null };
  let length = 1,
    unit = "days";
  if (["7", "30", "90"].includes(kind)) {
    length = Number(kind);
    d.setDate(d.getDate() + 1 - length);
  } else if (kind === "weekly") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  else if (kind === "month" || kind === "monthly") {
    d.setDate(1);
    unit = "months";
  } else if (kind === "year" || kind === "yearly") {
    d.setMonth(0, 1);
    unit = "years";
  } else throw Error("Unknown period");
  if (kind === "weekly") length = 7;
  return {
    start: +d,
    end: shift(length, unit),
    previous: shift(-length, unit),
  };
}
const clean = (s) => (typeof s === "string" && s.length <= 512 ? s.trim() : "");
export function validEvent(h) {
  const t = h?.track;
  return !!(
    typeof h?.id === "string" &&
    h.id &&
    !h.private &&
    Number.isSafeInteger(h.time) &&
    h.time >= 0 &&
    h.time < 8640000000000000 &&
    clean(t?.title) &&
    (t.artist == null ||
      (typeof t.artist === "string" && t.artist.length <= 512)) &&
    (!t.recordingVersion || typeof t.recordingVersion === "string") &&
    (!t.isrc || typeof t.isrc === "string") &&
    Number.isFinite(h.seconds) &&
    h.seconds >= 1 &&
    h.seconds <= 86400
  );
}
function bump(map, id, label, value) {
  if (!id) return;
  const item = map.get(id) || { label, count: 0, value };
  item.count++;
  map.set(id, item);
}
const top = (m, n = 10) =>
  [...m.values()]
    .sort(
      (a, b) =>
        b.count - a.count ||
        (a.label < b.label ? -1 : a.label > b.label ? 1 : 0),
    )
    .slice(0, n);
const startOf = (kind, time) => bounds(kind, time).start;
const hours = ["Night", "Morning", "Afternoon", "Evening"];
function summarize(events, firstSongs, firstArtists, moods, start, end, kind) {
  const songs = new Map(),
    artists = new Map(),
    genres = new Map(),
    languages = new Map(),
    tags = new Map(),
    days = new Map(),
    months = new Map(),
    times = new Map();
  const fresh = [],
    credits = [];
  let n = 0,
    seconds = 0,
    completed = 0,
    observed = 0,
    skips = 0,
    knownArtists = 0,
    knownGenre = 0,
    knownLanguage = 0,
    tagged = 0,
    first,
    latest;
  for (const { h, id, a } of events) {
    if (h.time < start || h.time >= end) continue;
    const t = h.track;
    n++;
    first ??= h.time;
    latest = h.time;
    seconds += h.seconds;
    if (typeof h.completed === "boolean") {
      observed++;
      if (h.completed) completed++;
    }
    if (h.skip === true) skips++;
    bump(
      songs,
      id,
      t.title + " · " + (clean(t.artist) || "Unknown credit"),
      t.artist ? t : { ...t, artist: "" },
    );
    if (firstSongs.get(id) === h.id) fresh.push(t.title);
    if (a) {
      knownArtists++;
      bump(artists, a, t.artist, t);
      if (firstArtists.get(a) === h.id) credits.push(t.artist);
    }
    for (const [v, map] of [
      [clean(t.genre), genres],
      [clean(t.language), languages],
    ])
      if (v) {
        bump(map, norm(v), v);
        if (map === genres) knownGenre++;
        else knownLanguage++;
      }
    const cats = moods.get(h.playlistId);
    if (cats?.length) {
      tagged++;
      for (const c of cats) bump(tags, c, c);
    }
    const date = calendar(h.time);
    bump(days, date, date);
    bump(months, date.slice(0, 7), date.slice(0, 7));
    const slot = hours[Math.floor(new Date(h.time).getHours() / 6)];
    bump(times, slot, slot);
  }
  let longest = 0,
    run = 0,
    last;
  for (const date of days.keys()) {
    const serial = Date.parse(date) / 86400000;
    run = serial === last + 1 ? run + 1 : 1;
    last = serial;
    longest = Math.max(longest, run);
  }
  const tracks = top(songs, 30);
  const stats = {
    start,
    end,
    n,
    first,
    latest,
    seconds,
    completed,
    observed,
    skips,
    knownArtists,
    knownGenre,
    knownLanguage,
    tagged,
    tracks,
    artists: top(artists),
    genres: top(genres),
    languages: top(languages),
    tags: top(tags),
    times: top(times),
    active: days.size,
    longest,
    peak: top(days, 1)[0],
    days:
      kind === "weekly"
        ? Object.fromEntries([...days].map(([d, x]) => [d, x.count]))
        : {},
    months:
      kind === "yearly"
        ? Object.fromEntries([...months].map(([d, x]) => [d, x.count]))
        : {},
    songCount: songs.size,
    artistCount: artists.size,
    newSongs: fresh.length,
    newArtists: credits.length,
    discoveries: fresh.slice(0, 5),
    credits: credits.slice(0, 5),
    repeats: n - songs.size,
    returning: n - fresh.length,
    knownCreditPlays: knownArtists - credits.length,
  };
  stats.identities = personalities(stats);
  stats.aura = aura(stats);
  return stats;
}
export function personalities(s) {
  if (s.n < 10) return [];
  const out = [];
  const add = (id, name, v, total, threshold, description) => {
    if (total >= 10 && v / total >= threshold)
      out.push({
        id,
        name,
        score: v / total,
        evidence: v + " of " + total + " " + description,
      });
  };
  const night = s.times.find((t) => t.label === "Night")?.count || 0;
  add(
    "night",
    "The Midnight Listener",
    night,
    s.n,
    0.5,
    "plays started between midnight and 6 am",
  );
  add(
    "repeat",
    "The Repeat Enthusiast",
    s.repeats,
    s.n,
    0.5,
    "plays revisited a recording within this period",
  );
  add(
    "loyal",
    "The Loyal Listener",
    s.artists[0]?.count || 0,
    s.n,
    0.5,
    "plays featured the same artist credit",
  );
  add(
    "variety",
    "The Eclectic Listener",
    s.artistCount,
    s.n,
    0.7,
    "plays represented distinct artist credits",
  );
  if (s.knownLanguage >= s.n * 0.7 && s.languages.length >= 3)
    add(
      "language",
      "The Language Voyager",
      s.knownLanguage - s.languages[0].count,
      s.knownLanguage,
      0.4,
      "language-tagged plays were outside the leading language",
    );
  return out
    .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1))
    .slice(0, 2);
}
export function aura(s) {
  if (s.n < 3) return null;
  const slot = s.times[0].label;
  const variety = s.artistCount / s.n;
  const hue = { Night: 266, Morning: 36, Afternoon: 176, Evening: 329 }[slot];
  const seed = [
    s.start,
    s.n,
    s.artistCount,
    s.songCount,
    s.active,
    slot,
    s.repeats,
  ]
    .join("/")
    .split("")
    .reduce(
      (h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0,
      2166136261,
    );
  const spread = 40 + Math.round(variety * 110);
  return {
    seed,
    name:
      {
        Night: "Midnight",
        Morning: "Golden",
        Afternoon: "Ocean",
        Evening: "Velvet",
      }[slot] +
      " " +
      (s.repeats >= s.n / 2 ? "Echo" : variety >= 0.6 ? "Horizon" : "Orbit"),
    colors: [hue, hue + spread, hue + spread + 60].map(
      (h) => "hsl(" + (h % 360) + " 83% 65%)",
    ),
    loops: 3 + Math.round((6 * s.repeats) / s.n),
    reason:
      slot +
      " leads the play count. Distinct credits shape the palette and repeat plays shape the curves.",
  };
}
export function analyze(
  { history, likes = [], lists = [] },
  kind = "30",
  now = Date.now(),
  anchor = now,
) {
  const events = new Map();
  let ignored = 0;
  for (const h of history) {
    if (!validEvent(h) || h.time > now) {
      ignored++;
      continue;
    }
    const old = events.get(h.id);
    if (
      !old ||
      h.seconds > old.seconds ||
      (h.seconds === old.seconds && h.completed === true)
    )
      events.set(h.id, h);
  }
  const ordered = [...events.values()].sort(
    (a, b) => a.time - b.time || (a.id < b.id ? -1 : 1),
  );
  const firstSongs = new Map(),
    firstArtists = new Map(),
    moods = new Map(),
    saved = new Set(),
    liked = new Set();
  const collect = (set, t) => {
    if (
      !clean(t?.title) ||
      (t.artist && !clean(t.artist)) ||
      (t.recordingVersion && !clean(t.recordingVersion)) ||
      (t.isrc && typeof t.isrc !== "string")
    )
      return;
    set.add(key(t));
  };
  for (const p of lists) {
    if (!p || !Array.isArray(p.tracks)) continue;
    if (p.id && clean(p.title))
      moods.set(
        p.id,
        classify(p.title).labels.map((x) => x.category),
      );
    for (const t of p.tracks) collect(saved, t);
  }
  for (const t of likes) collect(liked, t);
  const archive = new Set(),
    range = bounds(kind, anchor);
  const mapped = ordered.map((h) => {
    const id = key(h.track),
      a = norm(h.track.artist || "");
    if (!firstSongs.has(id)) firstSongs.set(id, h.id);
    if (a && !firstArtists.has(a)) firstArtists.set(a, h.id);
    if (kind.endsWith("ly")) archive.add(startOf(kind, h.time));
    return { h, id, a };
  });
  const section = (start, end) =>
    summarize(mapped, firstSongs, firstArtists, moods, start, end, kind);
  return {
    ignored,
    total: events.size,
    earliest: ordered[0]?.time,
    latest: ordered.at(-1)?.time,
    saved: saved.size,
    liked: liked.size,
    archive: [...archive].reverse(),
    current: section(range.start, range.end),
    before:
      range.previous === null ? null : section(range.previous, range.start),
  };
}

// Allowlist only aggregate values. No IDs, titles, event times or free text.
export function summary(s) {
  const ratio = (n, d = s.n) => (d ? Math.round((100 * n) / d) / 100 : null);
  return {
    version: 1,
    sample: s.n < 10 ? "sparse" : s.n < 50 ? "developing" : "established",
    artistCoverage: ratio(s.knownArtists),
    languageCoverage: ratio(s.knownLanguage),
    artistDiversity: ratio(s.artistCount, s.knownArtists),
    songDiversity: ratio(s.songCount),
    firstObserved: ratio(s.newSongs),
    artistShares: s.artists
      .slice(0, 5)
      .map((x) => ratio(x.count, s.knownArtists)),
    languages: s.languages
      .filter((x) => /^[a-z]{2,3}$/i.test(x.label))
      .map((x) => [norm(x.label), ratio(x.count, s.knownLanguage)]),
    timeBands: s.times.map((x) => [x.label, ratio(x.count)]),
  };
}
