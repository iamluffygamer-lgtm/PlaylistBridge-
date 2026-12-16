import { createHash } from "node:crypto";
import { identity, norm } from "../../identity.js";
export const digest = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export function check(ok) {
  if (!ok) throw new TypeError("Invalid intelligence input");
}
export function shape(obj, fields) {
  check(
    obj &&
      typeof obj === "object" &&
      !Array.isArray(obj) &&
      Object.keys(obj).length === fields.length &&
      fields.every((k) => Object.hasOwn(obj, k)),
  );
}
const label = (s) => {
  check(
    typeof s === "string" &&
      s.trim() &&
      s.length <= 120 &&
      /[\p{L}\p{N}]/u.test(s) &&
      !/[<>\p{Cc}\p{Cf}]|https?:|www\.|@/iu.test(s),
  );
  return s.trim();
};
// Browser submissions have no authority to assert provider IDs, ISRC or verified language.
export function candidate(raw) {
  shape(raw, ["title", "artist", "version", "featured"]);
  const title = label(raw.title),
    artist = label(raw.artist);
  check(Array.isArray(raw.featured) && raw.featured.length <= 3);
  const featured = raw.featured.map(label);
  const version = raw.version === "" ? "" : label(raw.version);
  const info = identity({ title, artist, recordingVersion: version, featured });
  const alias = digest(["facts-v1", info.canonicalId]);
  return {
    title,
    artist,
    featured,
    normalizedTitle: info.normalizedTitle,
    normalizedArtist: info.normalizedArtist,
    version: info.recordingVersion,
    alias,
  };
}
// For trusted, rights-cleared imports only. Names alone never link artist IDs.
export function mappingKeys(song, evidence = {}) {
  const keys = [];
  if (evidence.provider && evidence.id)
    keys.push(
      digest(["provider", evidence.provider, evidence.id, song.version]),
    );
  if (evidence.isrc && evidence.duration)
    keys.push(
      digest([
        "isrc",
        evidence.isrc,
        song.normalizedArtist,
        song.normalizedTitle,
        song.version,
        evidence.duration,
      ]),
    );
  if (evidence.album || evidence.duration)
    keys.push(
      digest([
        "release",
        song.alias,
        evidence.album || null,
        evidence.duration || null,
      ]),
    );
  keys.push(song.alias);
  return keys;
}
export function resolve(song, aliases, evidence = {}) {
  const verified = mappingKeys(song, evidence)
    .map((k) => aliases.get(k))
    .filter((a) => a?.verified && a.version === song.version);
  if (new Set(verified.map((a) => a.songId)).size > 1)
    return { id: song.alias, status: "conflict" };
  if (verified.length) return { id: verified[0].songId, status: "verified" };
  return { id: song.alias, status: "provisional" };
}
export function records(song, id, time) {
  const artists = [song.artist, ...song.featured].map((name, i) => ({
    id: digest(["credit", id, i, norm(name)]),
    name,
    normalized: norm(name),
    aliases: [],
    source: "contributor",
    confidence: 0.3,
    created: time,
    updated: time,
  }));
  return {
    artists,
    song: {
      ...song,
      id,
      artistId: artists[0].id,
      featuredIds: artists.slice(1).map((a) => a.id),
      language: null,
      confidence: 0.3,
      source: "contributor",
      status: "provisional",
      schema: 1,
      first: time,
      last: time,
    },
  };
}
