import { taxonomy } from "./classification.js";
export const dimensions = {
  mood: taxonomy.filter((t) => t.dimension === "mood").map((t) => t.name),
  activity: [
    ...taxonomy.filter((t) => t.dimension === "activity").map((t) => t.name),
    "Road Trip",
    "Late Night",
  ],
  language: ["English", "Hindi", "Marathi"],
  genre: [
    "Pop",
    "Rock",
    "Hip-Hop",
    "Electronic",
    "Classical",
    "Jazz",
    "Bollywood",
    "Indie",
    "Folk",
    "R&B",
    "Country",
    "Dance",
    "Soundtrack",
    "Alternative",
    "Metal",
  ],
};
export const reasons = {
  spam: "Spam",
  misleading: "Misleading metadata",
  abuse: "Harassment",
  content: "Inappropriate content",
  personal: "Personal information",
  rights: "Copyright",
  broken: "Broken collection",
};
export const tags = (m) => [
  ...new Set(
    [
      m.category,
      ...Object.keys(dimensions).flatMap((k) => m.details?.[k] || []),
    ].filter(Boolean),
  ),
];
export const eligible = (m) =>
  m.state === "active" && m.visibility === "public" && m.listed === true;
export function matches(m, f) {
  return (
    eligible(m) &&
    (!f.kind || m.kind === f.kind) &&
    m.trackCount >= Number(f.min || 0) &&
    (!f.max || m.trackCount <= Number(f.max)) &&
    (!f.since || m[f.date] >= Date.parse(f.since)) &&
    Object.keys(dimensions).every((k) => !f[k] || tags(m).includes(f[k])) &&
    [m.name, m.details?.creator, ...tags(m)]
      .join(" ")
      .toLowerCase()
      .includes((f.search || "").trim().toLowerCase())
  );
}
export function ranked(rows, view, now = Date.now(), interests = [], source) {
  const day = Math.floor(now / 86400000);
  const seen = new Set();
  const result = rows
    .filter(eligible)
    .filter((m) => m.id !== source?.id && !seen.has(m.id) && seen.add(m.id))
    .map((m) => {
      const labels = tags(m),
        overlap = labels.filter((x) => interests.includes(x));
      const quality =
        Number(!!m.publicDescription.trim()) +
        Math.min(3, labels.length) +
        Number(m.uniqueCount >= 5);
      return {
        m,
        quality,
        overlap,
        score:
          quality +
          Math.max(0, 3 - Math.floor((now - m.createdAt) / 604800000)),
      };
    })
    .sort(
      (a, b) =>
        (view === "Updated"
          ? b.m.updatedAt - a.m.updatedAt
          : view === "Recent"
            ? 0
            : view === "Weekly" || view === "Hidden Gems"
              ? b.quality - a.quality
              : view === "For you" || source
                ? b.overlap.length - a.overlap.length
                : b.score - a.score) ||
        b.m.createdAt - a.m.createdAt ||
        a.m.id.localeCompare(b.m.id),
    );
  if (view === "For you" || source)
    return result.filter((x) => x.overlap.length);
  if (view === "Weekly" || view === "Hidden Gems") {
    const offset =
      (view === "Weekly" ? Math.floor((day + 3) / 7) : day) %
      Math.max(result.length, 1);
    result.push(...result.splice(0, offset));
    const used = new Set();
    const diverse = [],
      rest = [];
    for (const item of result) {
      const label = tags(item.m).find((x) => !used.has(x));
      (label ? diverse : rest).push(item);
      if (label) used.add(label);
    }
    return diverse.concat(rest).slice(0, view === "Weekly" ? 10 : 5);
  }
  return result;
}
export function radioCandidates(candidates, songs, level, language) {
  const clean = (s) =>
    s
      .toLowerCase()
      .normalize("NFKC")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const original = new Set(
    songs.flatMap((s) => s.split(" - ").concat(s)).map(clean),
  );
  const used = new Set();
  return candidates
    .filter((t) => {
      const key = clean(t.title) + "|" + clean(t.artist);
      if (
        !t.artist ||
        !t.title ||
        original.has(clean(t.title)) ||
        used.has(key) ||
        (language && t.language !== language)
      )
        return false;
      used.add(key);
      return true;
    })
    .sort(
      (a, b) =>
        (level === "Explore" ? 1 : -1) *
        (Number(original.has(clean(a.artist))) -
          Number(original.has(clean(b.artist)))),
    )
    .slice(0, level === "Explore" ? 20 : 10);
}
