import { dimensions } from "../../community.js";
// Pure validation shared by the server handlers and contract tests.
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { categories } from "../../classification.js";
function check(ok) {
  if (!ok) throw Error("Invalid payload");
}
function shape(value, keys) {
  check(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.keys(value).length === keys.length &&
      keys.every((k) => Object.hasOwn(value, k)),
  );
}
function label(s, n) {
  check(
    typeof s === "string" &&
      s.trim() &&
      s.length <= n &&
      !/[\u0000-\u001f]/.test(s),
  );
  return s.trim();
}
export function publication(input) {
  const optional = [
    "publicDescription",
    "cover",
    "category",
    "durationMinutes",
    "details",
  ].filter((k) => Object.hasOwn(input, k));
  shape(input, ["kind", "visibility", "name", "playlists", ...optional]);
  const { publicDescription = "", cover = "Auto", category = "" } = input;
  check(
    typeof publicDescription === "string" &&
      publicDescription.length <= 1000 &&
      !/[\x00-\x08\x0b-\x1f]/.test(publicDescription),
  );
  check(
    ["Auto", "Iris", "Lagoon", "Ember"].includes(cover) &&
      (!category ? category === "" : categories.includes(category)),
  );
  const durationMinutes = input.durationMinutes ?? null;
  check(
    durationMinutes === null ||
      (Number.isSafeInteger(durationMinutes) &&
        durationMinutes > 0 &&
        durationMinutes <= 36000000),
  );
  const { kind, visibility, playlists } = input;
  check(
    ["playlist", "folder", "collection"].includes(kind) &&
      ["public", "unlisted"].includes(visibility),
  );
  check(
    Array.isArray(playlists) &&
      (kind === "playlist" ? playlists.length === 1 : playlists.length <= 50),
  );
  const details = input.details;
  if (Object.hasOwn(input, "details")) {
    shape(details, ["version", "creator", ...Object.keys(dimensions)]);
    check(
      details.version === 1 &&
        (details.creator === "" ||
          (label(details.creator, 48) === details.creator &&
            !/[<>\u202a-\u202e\u2066-\u2069]/u.test(details.creator))),
    );
    for (const [key, values] of Object.entries(dimensions)) {
      const a = details[key];
      check(
        Array.isArray(a) &&
          a.length <= 4 &&
          new Set(a).size === a.length &&
          a.every((v) => values.includes(v)),
      );
    }
  }
  const out = {
    ...(details ? { details } : {}),
    kind,
    visibility,
    name: label(input.name, 200),
    publicDescription,
    durationMinutes,
    cover,
    category,
    playlists: playlists.map((p) => {
      shape(p, [
        "name",
        "songs",
        ...(Object.hasOwn(p, "cover") ? ["cover"] : []),
      ]);
      check(["Auto", "Iris", "Lagoon", "Ember"].includes(p.cover ?? "Auto"));
      check(Array.isArray(p.songs) && p.songs.length <= 500);
      return {
        name: label(p.name, 200),
        cover: p.cover ?? "Auto",
        songs: p.songs.map((s) => label(s, 512)),
      };
    }),
  };
  check(Buffer.byteLength(JSON.stringify(out)) <= 512 * 1024);
  return out;
}
export function contribution(item) {
  shape(item, ["apple", "category", "confidence", "version"]);
  check(
    typeof item.apple === "string" &&
      /^\d{1,20}$/.test(item.apple) &&
      categories.includes(item.category) &&
      [0.8, 0.95].includes(item.confidence) &&
      item.version === 1,
  );
  return { ...item };
}
const hash = (t) => createHash("sha256").update(t).digest();
export function issue() {
  const token = randomBytes(32).toString("base64url");
  return {
    id: randomBytes(24).toString("base64url"),
    token,
    digest: hash(token).toString("hex"),
  };
}
export function manages(token, digest) {
  return (
    typeof token === "string" &&
    /^[\w-]{43}$/.test(token) &&
    typeof digest === "string" &&
    /^[a-f0-9]{64}$/.test(digest) &&
    timingSafeEqual(hash(token), Buffer.from(digest, "hex"))
  );
}
export function transition(current, digest, token, revision, input) {
  check(
    current.state === "active" &&
      current.revision === revision &&
      manages(token, digest),
  );
  if (input === null) return { state: "revoked", revision: revision + 1 };
  const next = publication(input);
  check(current.kind === next.kind);
  return { ...next, state: "active", revision: revision + 1 };
}

// Supply a trusted, pseudonymous bucket key and a server transaction adapter.
// A retry reads the latest count before writing. Expiry is only for cleanup.
export async function reserve(runTransaction, key, now, limit, batch = false) {
  check(
    /^[a-f0-9]{64}$/.test(key) &&
      Number.isSafeInteger(now) &&
      now >= 0 &&
      Number.isSafeInteger(limit) &&
      limit > 0,
  );
  const window = Math.floor(now / 60000);
  return runTransaction(async (tx) => {
    const path = "rateBuckets/" + key + "-" + window;
    const used = (await tx.read(path))?.count ?? 0;
    if (used >= limit) return false;
    const amount = batch ? Math.min(2, limit - used) : 1;
    tx.set(path, {
      count: used + amount,
      expiresAt: new Date((window + 2) * 60000),
    });
    return batch ? amount : true;
  });
}
