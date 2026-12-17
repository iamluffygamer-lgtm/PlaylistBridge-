import { norm, key, profile, rank, unique, weights, search } from "./music.js";
export const DAY = 86400000;
export function calendar(time, weekly = false) {
  const d = new Date(time);
  if (weekly) d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((x) => String(x).padStart(2, "0"))
    .join("-");
}
export const allowed = (t, p) =>
  !p.hidden?.includes(norm(t.artist)) && !p.disliked?.includes(key(t));
export function taste(lists, likes, history, p, weekly = false) {
  const local = p.off
    ? []
    : unique([
        ...likes,
        ...history.filter((h) => !h.skip).map((h) => h.track),
        ...lists.flatMap((l) => l.tracks),
      ]);
  const model = profile([], lists, likes, history, p, {
    ...weights,
    skip: -0.5,
  });
  if (!p.off) {
    for (const language of p.languages || [])
      model.languages.set(norm(language), 6);
    if (!weekly)
      for (const h of history.slice(0, 40)) {
        if (!h.skip && Date.now() - h.time < 7 * DAY) {
          const a = norm(h.track.artist);
          model.artists.set(a, (model.artists.get(a) || 0) + 2);
        }
      }
  }
  const top = (m) =>
    [...m]
      .filter(([s, n]) => s && n > 0 && !p.hidden?.includes(s))
      .sort((a, b) => b[1] - a[1])
      .map(([s]) => s);
  const artists = top(model.artists),
    genres = top(model.genres);
  return {
    model,
    local,
    artists,
    genres,
    personal: !!(
      artists.length ||
      genres.length ||
      top(model.languages).length
    ),
  };
}
export function seeds({ artists, genres }, date) {
  const n = Math.floor(Date.parse(date) / DAY);
  const pick = (a) => a[n % Math.min(8, a.length)];
  return [
    ...new Set(
      [
        pick(artists),
        pick(genres) || pick(["Jazz", "Pop", "Indie rock", "Soul"]),
      ].filter(Boolean),
    ),
  ];
}
export function choose(pool, ctx, p, history, date, size) {
  const known = new Set(ctx.local.map(key)),
    recent = new Set(history.flatMap((h) => h.tracks.map(key)));
  const input = unique([...pool, ...ctx.local])
    .filter((t) => allowed(t, p))
    .slice(0, 600);
  const ranked = rank(input, ctx.model, [], p, date);
  const reasons = new Map(ranked.map(({ t, reason }) => [key(t), reason]));
  const rows = unique([...ranked.map((r) => r.t), ...input]);
  const used = new Map(),
    out = [];
  while (rows.length && out.length < size) {
    const familiar = (size === 1 ? 2 : out.length % 5) < (p.familiar ?? 2);
    const cost = (t) =>
      1000 * Number(recent.has(key(t))) +
      5 * (used.get(norm(t.artist)) || 0) +
      2 * Number(known.has(key(t)) !== familiar) +
      Number(!reasons.has(key(t)));
    let best = 0;
    for (let i = 1; i < rows.length; i++)
      if (cost(rows[i]) < cost(rows[best])) best = i;
    const [t] = rows.splice(best, 1),
      a = norm(t.artist);
    used.set(a, 1 + (used.get(a) || 0));
    out.push(t);
  }
  return {
    tracks: out,
    reasons: out.map(
      (t) =>
        reasons.get(key(t)) ||
        (known.has(key(t))
          ? "From your library or listening history"
          : "Provider search result"),
    ),
  };
}
export function clusters(tracks) {
  const sets = [];
  for (const k of ["genre", "language", "artist"]) {
    const groups = new Map();
    for (const t of tracks)
      if (t[k]) {
        const id = norm(t[k]);
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push(t);
      }
    for (const group of [...groups.values()].sort(
      (a, b) => b.length - a.length,
    )) {
      const part = group.slice(0, 20);
      if (
        part.length < 3 ||
        sets.some(
          (s) =>
            s.tracks.filter((t) => part.includes(t)).length >=
            0.6 * Math.min(s.tracks.length, part.length),
        )
      )
        continue;
      sets.push({ name: part[0][k] + " · " + k + " mix", tracks: part });
      if (sets.length === 6) return sets;
    }
  }
  return sets;
}
export function continuation(
  seed,
  getPrefs,
  lookup = search,
  onBatch = () => {},
) {
  const ctrl = new AbortController(),
    model = profile(seed, [], [], [], { off: true });
  const terms = [
    ...new Set([...model.genres.keys(), ...model.artists.keys()]),
  ].slice(0, 4);
  let busy = false,
    reserve = [];
  return {
    cancel: () => ctrl.abort(),
    async next(queue) {
      const p = getPrefs();
      if (busy || ctrl.signal.aborted || !p.continueRadio || p.private)
        return [];
      busy = true;
      try {
        let rows = rank(reserve, model, queue, p);
        while (terms.length && p.hidden?.includes(terms[0])) terms.shift();
        if (!rows.length && terms.length) {
          reserve = await lookup(terms.shift(), ctrl.signal, false, !p.off);
          rows = rank(reserve, model, queue, getPrefs());
        }
        if (
          ctrl.signal.aborted ||
          getPrefs().private ||
          !getPrefs().continueRadio
        )
          return [];
        const tracks = rows.slice(0, 10).map(({ t }) => t);
        if (tracks.length) onBatch(tracks);
        return tracks.map((t) => ({ ...t, query: t.artist + " " + t.title }));
      } catch {
        terms.length = 0;
        return [];
      } finally {
        busy = false;
      }
    },
  };
}
