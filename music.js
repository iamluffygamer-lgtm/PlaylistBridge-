import { uid } from "./storage.js";
import { norm, identity } from "./identity.js";
export { norm };
export { search } from "./providers.js";
export function key(t) {
  const title = norm(t.title),
    version = norm(t.recordingVersion || "");
  const parts = [title, norm(t.artist || "")];
  if (
    version &&
    !version.split(" ").every((w) => title.split(/[^a-z0-9]+/).includes(w))
  )
    parts.push(version);
  if (t.isrc) parts.push(t.isrc);
  return JSON.stringify(parts);
}
export const unique = (a) => {
  const seen = new Set();
  return a.filter((t) => !seen.has(key(t)) && seen.add(key(t)));
};
export const art = (s) =>
  typeof s === "string" &&
  /^https:\/\/[a-z0-9.-]+\.mzstatic\.com\/[a-zA-Z0-9_./%~-]+$/.test(s) &&
  s.length < 2048
    ? s
    : "";
export function track(t) {
  const {
    title,
    artist = "",
    genre = "",
    language = "",
    image = "",
    duration = 0,
    apple = "",
    videoId = "",
    time = Date.now(),
  } = t;
  if (
    ![title, artist, genre, language].every(
      (x) => typeof x === "string" && x.length <= 512,
    ) ||
    !title.trim() ||
    !Number.isSafeInteger(time) ||
    time < 0 ||
    time > 8640000000000000 ||
    !Number.isFinite(duration) ||
    duration < 0 ||
    duration > 86400 ||
    art(image) !== image ||
    typeof apple !== "string" ||
    !/^\d{0,20}$/.test(apple) ||
    typeof videoId !== "string" ||
    !/^([\w-]{11})?$/.test(videoId)
  )
    throw Error("Invalid track metadata");
  return {
    ...identity(t),
    ...(typeof t.inputLabel === "string" && t.inputLabel.length <= 512
      ? { inputLabel: t.inputLabel }
      : {}),
    id: uid(),
    title,
    artist,
    genre,
    language,
    image,
    duration,
    apple,
    videoId,
    time,
  };
}
export const weights = {
  seed: 8,
  like: 5,
  saved: 1,
  play: 2,
  replay: 3,
  skip: -4,
  accepted: 4,
  explicit: 6,
  genre: 0.45,
  language: 0.2,
};
export function profile(seed, lists, likes, history, prefs, w = weights) {
  const artists = new Map(),
    genres = new Map(),
    languages = new Map();
  function add(m, k, v) {
    if (k) m.set(norm(k), (m.get(norm(k)) || 0) + v);
  }
  function signal(t, v) {
    add(artists, t.artist, v);
    add(genres, t.genre, v * w.genre);
    add(languages, t.language, v * w.language);
  }
  if (!prefs.off) {
    lists.forEach((p) => p.tracks.forEach((t) => signal(t, w.saved)));
    likes.forEach((t) => signal(t, w.like));
    history.forEach((h) =>
      signal(
        h.track,
        (h.skip ? w.skip : h.replay ? w.replay : w.play) /
          (1 + (Date.now() - h.time) / 2592000000),
      ),
    );
    for (const a of prefs.accepted || []) add(artists, a, w.accepted);
    for (const a of prefs.artists || []) add(artists, a, w.explicit);
    for (const g of prefs.genres || []) add(genres, g, w.explicit);
  }
  seed.forEach((t) => signal(t, w.seed));
  return { artists, genres, languages };
}
export function rank(pool, profile, exclude, prefs, day = "", similar = false) {
  const seen = new Set(exclude.map(key)),
    used = new Map(),
    rows = [];
  for (const t of unique(pool)) {
    const a = norm(t.artist),
      g = norm(t.genre),
      k = key(t);
    if (
      !a ||
      seen.has(k) ||
      prefs.hidden?.includes(a) ||
      prefs.disliked?.includes(k)
    )
      continue;
    const artist = profile.artists.get(a) || 0,
      genre = profile.genres.get(g) || 0,
      language = profile.languages.get(norm(t.language)) || 0;
    if (similar && artist) continue;
    let score = artist + genre + language + (t.graphBonus || 0);
    if (score <= 0) continue;
    if (day)
      score *=
        1 +
        ([...(day + k)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) %
          100) /
          100;
    rows.push({
      t,
      score,
      reason:
        t.graphReason ||
        (artist > 0
          ? "Artist match · " + t.artist
          : genre > 0
            ? "Genre match · " + t.genre
            : "Language match · " + t.language),
    });
  }
  const out = [];
  while (rows.length) {
    let best = -1,
      i = 0;
    rows.forEach(({ t, score }, j) => {
      let v = score / (1 + (used.get(norm(t.artist)) || 0));
      if (v > best) {
        best = v;
        i = j;
      }
    });
    let [r] = rows.splice(i, 1),
      a = norm(r.t.artist);
    used.set(a, (used.get(a) || 0) + 1);
    out.push(r);
  }
  return out;
}
