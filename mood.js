import { norm, key, profile, rank, search } from "./music.js";
import { allowed, taste } from "./discovery.js";
import { classify, taxonomy } from "./classification.js";
import { starters } from "./mood-starters.js";
import { request, community, combine } from "./graph-client.js";

const fold = (s) =>
  norm(s)
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .trim();
const includes = (s, term) =>
  fold(term)
    ? (" " + fold(s) + " ").includes(" " + fold(term) + " ")
    : norm(s).includes(norm(term));
export const scoring = {
  tag: 24,
  artist: 18,
  seed: 12,
  genre: 8,
  repeat: 7,
  preference: 6,
};
export function accepts(row, r, p) {
  const { t, voice, tags = [] } = row;
  const artist = [t.artist, ...(t.featured || [])].join(" ");
  if (!t.artist || !allowed(t, p) || p.hidden?.some((a) => includes(artist, a)))
    return false;
  if (
    r.language &&
    (!["editorial", "community", "graph"].includes(row.origin) ||
      norm(t.language || "") !== r.language)
  )
    return false;
  if (r.voice && voice !== r.voice) return false;
  if (
    r.negative.length &&
    (!tags.length || r.negative.some((c) => tags.includes(c)))
  )
    return false;
  if (r.avoid.some((a) => includes(artist, a) || includes(t.title, a)))
    return false;
  if (
    r.songs.some(
      (s) =>
        includes(t.title, s) ||
        includes(t.title + " " + t.artist, s) ||
        includes(t.artist + " " + t.title, s),
    )
  )
    return false;
  const versionText = t.title + " " + (t.recordingVersion || "");
  return !r.versions.some(
    (v) =>
      includes(versionText, v) ||
      (/^remaster/i.test(v) && /\bremastered?\b/i.test(versionText)),
  );
}

let starterRows;
function editorial() {
  return (starterRows ??= starters());
}
export function localPool(
  { lists, likes, historyRows, prefs, entries },
  seeds,
) {
  const ctx = taste(lists, likes, historyRows, prefs);
  const known = new Set(ctx.local.map(key));
  const recent = new Set(
    prefs.off ? [] : entries.slice(0, 8).flatMap((e) => e.tracks.map(key)),
  );
  const rows = editorial().map((x) => ({ ...x, origin: "editorial" }));
  const add = (t, origin, tags = []) => rows.push({ t, origin, tags });
  seeds.slice(0, 100).forEach((t) => add(t, "seed"));
  if (!prefs.off) {
    for (const list of lists) {
      const tags = classify(list.title).labels.map((l) => l.category);
      for (const t of list.tracks.slice(0, 100)) add(t, "playlist", tags);
      if (rows.length >= 400) break;
    }
    ctx.local.slice(0, 120).forEach((t) => add(t, "local"));
    for (const t of entries
      .slice(0, 4)
      .flatMap((e) => e.tracks)
      .slice(0, 80))
      add(t, "cache");
  }
  return { rows, known, recent, ctx };
}
export const genres = [
  "Indie",
  "Bollywood",
  "Jazz",
  "Rock",
  "Pop",
  "Classical",
  "Ambient",
  "Dance",
  "Hip-Hop",
  "Acoustic",
];
const style = {
  Calm: "Ambient",
  Studying: "Classical",
  Focus: "Ambient",
  Coding: "Ambient",
  Workout: "Dance",
  Energetic: "Dance",
  Party: "Dance",
  Driving: "Rock",
  Happy: "Pop",
  "Rainy Day": "Indie",
  Running: "Dance",
  Sleeping: "Ambient",
  Relaxing: "Ambient",
};
export function terms(r, seeds) {
  // Only the separate online lookup field can supply an arbitrary search term.
  const genre = genres.find((g) => norm(g) === norm(r.genre));
  const selected = [...new Set(seeds.map((t) => t.artist).filter(Boolean))];
  const reviewed = editorial()
    .map((x) => x.t.artist)
    .filter((a) => r.artists.some((v) => norm(a) === norm(v)));
  return [
    ...new Set(
      [
        r.lookup,
        genre,
        ...selected,
        ...reviewed,
        ...[...r.stages, ...r.tags].map((c) => style[c]),
      ]
        .filter(Boolean)
        .map(norm),
    ),
  ].slice(0, 2);
}
export async function retrieve(r, seeds, prefs, signal, api = {}) {
  signal.throwIfAborted();
  const rows = [],
    errors = [];
  const query = api.search || search;
  if (r.external)
    for (const term of terms(r, seeds)) {
      signal.throwIfAborted();
      try {
        const tracks = await query(
          term,
          signal,
          false,
          !prefs.private && !prefs.off,
        );
        for (const t of tracks.slice(0, 100))
          rows.push({ t, origin: "provider", tags: [], term });
      } catch {
        errors.push("Apple search unavailable");
      }
      signal.throwIfAborted();
    }
  if (r.community && !prefs.private) {
    const category = taxonomy.find(
      (c) => c.name === (r.stages[0] || r.tags[0]),
    )?.id;
    try {
      if (category && api.community) {
        const tracks = await api.community(
          "category=" + category,
          signal,
          false,
          !prefs.off,
        );
        for (const t of tracks.slice(0, 25))
          rows.push({
            t,
            origin: "community",
            tags: [r.stages[0] || r.tags[0]],
          });
      }
    } catch {
      errors.push("Community rankings unavailable");
    }
    signal.throwIfAborted();
    if (seeds.length)
      try {
        const flags = await (api.request || request)("graph/status", signal);
        if (flags?.recommend) {
          const options = { flags, style: "Stay in the vibe" };
          const data = await community(seeds, signal, options);
          for (const t of combine(
            data,
            options,
            profile(seeds, [], [], [], { off: true }),
            new Set(),
          ).slice(0, 50))
            rows.push({ t, origin: "graph", tags: [] });
        }
      } catch {
        errors.push("Connections unavailable");
      }
  }
  signal.throwIfAborted();
  return { rows, errors };
}
export function generate(
  r,
  state,
  seeds = [],
  extra = [],
  previous = [],
  variation = 0,
  weights = scoring,
) {
  if (!Number.isInteger(r.count) || r.count < 1 || r.count > 100)
    throw Error("Choose 1–100 songs");
  if (r.stages.length === 1 || r.stages.length > 4 || r.stages.length > r.count)
    throw Error(
      "Choose two to four stages with room for at least one song each",
    );
  const { prefs } = state;
  const { rows, known, recent, ctx } = localPool(state, seeds);
  const model = profile(seeds, [], [], [], { off: true });
  const seedKeys = new Set(seeds.map(key));
  const pool = rows.concat(extra.slice(0, 275));
  const blocked = new Set(
    pool
      .filter((x) => x.tags.some((c) => r.negative.includes(c)))
      .map((x) => key(x.t)),
  );
  const eligible = pool.filter(
    (row) => !blocked.has(key(row.t)) && accepts(row, r, prefs),
  );
  const stages = r.stages.length ? r.stages : [""];
  return stages.map((stage, i) => {
    const categories = stage ? [stage] : r.tags;
    const amount =
      Math.floor(r.count / stages.length) + Number(i < r.count % stages.length);
    const choices = new Map();
    for (const row of eligible) {
      const { t, tags, origin } = row,
        id = key(t);
      const matches = tags.filter((c) => categories.includes(c));
      const explicit =
        !!(r.lookup && includes(t.artist, r.lookup)) ||
        r.artists.some((a) => includes(t.artist, a)) ||
        r.songRefs.some((s) => fold(t.title) === fold(s));
      const same =
        seedKeys.has(id) ||
        model.artists.has(norm(t.artist)) ||
        origin === "graph";
      const related = t.genre && model.genres.has(norm(t.genre));
      const genre = r.genre && includes(t.genre, r.genre);
      const broad =
        origin === "provider" &&
        row.term &&
        categories.some((c) => style[c] && norm(style[c]) === row.term) &&
        includes(t.genre, row.term);
      if (
        categories.length &&
        !matches.length &&
        !broad &&
        ((!explicit && !same) || stage)
      )
        continue;
      if (
        !matches.length &&
        !explicit &&
        !same &&
        !genre &&
        !related &&
        !broad &&
        !(
          r.voice &&
          !categories.length &&
          !seeds.length &&
          !r.artists.length &&
          !r.songRefs.length
        )
      )
        continue;
      const tagScore = matches.reduce(
        (n, c) => n + (r.weights[c] || 1) * weights.tag,
        0,
      );
      const familiar =
        known.has(id) ||
        (!prefs.off && prefs.artists?.some((a) => includes(t.artist, a)));
      const preference =
        (2 - r.intensity) * weights.preference * (familiar ? 1 : 0);
      const duration =
        r.minutes && t.duration
          ? Math.max(
              0,
              6 - Math.abs(t.duration - (r.minutes * 60) / r.count) / 30,
            )
          : 0;
      const score =
        duration +
        tagScore +
        Math.min(t.graphBonus || 0, 12) +
        weights.artist * Number(explicit) +
        weights.seed * Number(same) +
        weights.genre * Number(!!genre || !!related) +
        preference -
        (recent.has(id) ? weights.repeat : 0) -
        (variation && previous.some((x) => key(x.t) === id) ? 50 : 0);
      const reason =
        [
          matches.length
            ? ({
                editorial: "Editorial pick",
                playlist: "Local playlist title",
                community: "Community category",
              }[origin] || "Category") +
              " · " +
              matches.join(" + ")
            : "",
          explicit ? "Selected artist or title" : "",
          same
            ? origin === "graph"
              ? "Community seed connection"
              : "Selected song or artist"
            : "",
          genre || related || broad ? "Genre · " + t.genre : "",
          familiar ? "In your library or preferences" : "",
          r.language ? "Language · " + r.language : "",
        ]
          .filter(Boolean)
          .join(" · ") || "Editorial voice selection";
      if (!choices.has(id) || choices.get(id).score < score)
        choices.set(id, { ...row, reason, score, stage, index: i });
    }
    const candidates = [...choices.values()].map(({ t, score }) => ({
      ...t,
      graphBonus: Math.max(1, score + 60),
    }));
    const bounded = {
      ...ctx.model,
      artists: new Map(
        [...ctx.model.artists].map(([a, v]) => [
          a,
          Math.max(-3, Math.min(v, 10)),
        ]),
      ),
      genres: new Map(),
      languages: new Map(),
    };
    const ranked = rank(
      candidates,
      bounded,
      [],
      prefs,
      variation ? String(variation) : "",
    );
    return { stage, amount, rows: ranked.map(({ t }) => choices.get(key(t))) };
  });
}

// Preserve locked and unselected rows. Reserve their identities across stages.
export function refine(groups, old = [], change = () => true, append = false) {
  const keep = old.filter((x) => x.locked || !change(x) || append);
  const seen = new Set(keep.map((x) => key(x.t)));
  const result = [];
  for (const [i, g] of groups.entries()) {
    const prior = old.filter((x) => x.index === i);
    const pinned = keep.filter((x) => x.index === i);
    if (pinned.length > g.amount)
      throw Error("Increase the count or unlock some songs.");
    const available = g.rows.filter((x) => !seen.has(key(x.t)));
    let slots = g.amount - pinned.length;
    const take = () => {
      if (slots <= 0 || !available.length) return;
      const x = available.shift();
      seen.add(key(x.t));
      slots--;
      result.push(x);
    };
    for (const x of prior) {
      if (keep.includes(x)) result.push(x);
      else take();
    }
    while (slots && available.length) take();
  }
  if (keep.some((x) => !result.includes(x)))
    throw Error("Unlock songs before removing their stage.");
  return result;
}
