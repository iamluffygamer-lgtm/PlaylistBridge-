export const norm = (s) =>
  s.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
const text = (v = "", max = 512) => {
  if (typeof v !== "string" || v.length > max)
    throw Error("Invalid music metadata");
  return v;
};
export function identity(t) {
  const normalizedTitle = norm(t.title),
    normalizedArtist = norm(t.artist || "");
  const album = text(t.album),
    year = t.year ?? null,
    isrc = text(t.isrc, 12).toUpperCase();
  if (
    (year !== null &&
      (!Number.isInteger(year) || year < 1000 || year > 9999)) ||
    (isrc && !/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc))
  )
    throw Error("Invalid release metadata");
  const featured =
    t.featured ??
    [normalizedArtist, normalizedTitle].flatMap(
      (value) =>
        value.match(/\b(?:feat\.?|ft\.?|featuring)\s+([^()[\]]+)/)?.slice(1) ??
        [],
    );
  if (!Array.isArray(featured) || featured.length > 64)
    throw Error("Invalid artist credits");
  const recordingVersion =
    norm(text(t.recordingVersion)) ||
    normalizedTitle
      .match(
        /\b(live|remix|instrumental|cover|slowed|acoustic|sped up|remaster(?:ed)?|karaoke)\b/g,
      )
      ?.join(" ") ||
    "";
  const providerIds = { apple: t.apple || "", youtube: t.videoId || "" };
  const source = isrc
    ? "isrc"
    : t.apple
      ? "apple"
      : t.videoId
        ? "youtube"
        : "local";
  // Local candidates are provisional. Keep qualifiers and conflicting release evidence.
  const evidence = isrc ||
    t.apple ||
    t.videoId || [norm(album), year, t.duration || 0];
  const canonicalId = JSON.stringify([
    "pb1",
    source,
    evidence,
    normalizedTitle,
    normalizedArtist,
    recordingVersion,
    featured.map((x) => norm(text(x))),
  ]);
  return {
    normalizedTitle,
    normalizedArtist,
    album,
    year,
    isrc,
    featured,
    recordingVersion,
    providerIds,
    canonicalId,
    provenance: text(t.provenance ?? source, 64),
    confidence: { isrc: 0.95, apple: 0.85, youtube: 0.6, local: 0.3 }[source],
  };
}
