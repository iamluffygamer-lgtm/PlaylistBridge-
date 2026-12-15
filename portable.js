import { uid, stores } from "./storage.js";
import { track, key, norm } from "./music.js";
export const colors = ["Auto", "Iris", "Lagoon", "Ember"];
export const limit = 32 * 1024 * 1024;
function check(v) {
  if (!v) throw Error("Invalid or damaged backup");
}
function str(v, n = 200) {
  check(typeof v === "string" && v.length <= n);
  return v;
}
function date(n) {
  check(Number.isSafeInteger(n) && n >= 0 && n < 8640000000000000);
  return n;
}
export async function cover(file, restore = false) {
  if (file.size > 5242880 || !/^image\/(png|jpeg|webp)$/.test(file.type))
    throw Error("Choose a PNG, JPEG or WebP up to 5 MB");
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const w = img.naturalWidth,
      h = img.naturalHeight,
      size = Math.min(w, h);
    if (!size || Math.max(w, h) > (restore ? 512 : 4096))
      throw Error("Image dimensions too large");
    const c = document.createElement("canvas");
    c.width = c.height = Math.min(size, 512);
    c.getContext("2d").drawImage(
      img,
      (w - size) / 2,
      (h - size) / 2,
      size,
      size,
      0,
      0,
      c.width,
      c.height,
    );
    return c.toDataURL("image/jpeg", 0.84);
  } finally {
    URL.revokeObjectURL(url);
  }
}
const clean = ({ id, rev, ...rest }) => rest;
const song = (t) => clean(track(t));
export function pack(
  playlists,
  likes = [],
  history = [],
  prefs = {},
  single = false,
) {
  return JSON.stringify({
    format: single ? "pbplaylist" : "pblibrary",
    version: 1,
    exported: Date.now(),
    playlists: playlists.map((p) => ({
      ...clean(p),
      tracks: p.tracks.map(song),
    })),
    ...(single
      ? {}
      : {
          likes: likes.map(song),
          history: history.map((h) => ({ ...clean(h), track: song(h.track) })),
          preferences: clean(prefs),
        }),
  });
}
export async function parse(file) {
  if (file.size > limit) throw Error("Backup exceeds 32 MB");
  const b = JSON.parse(await file.text(), (k, v) => {
    check(!["__proto__", "prototype", "constructor"].includes(k));
    return v;
  });
  check(["pbplaylist", "pblibrary"].includes(b.format));
  if (b.version !== 1) throw Error("Unsupported backup version");
  date(b.exported);
  check(
    Array.isArray(b.playlists) &&
      (b.format === "pblibrary" || b.playlists.length === 1),
  );
  const lists = [];
  for (const p of b.playlists) {
    let image = p.cover;
    if (!colors.includes(image)) {
      check(
        typeof image === "string" &&
          image.length < 1000000 &&
          /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(image),
      );
      image = await cover(
        new Blob(
          [Uint8Array.from(atob(image.split(",")[1]), (c) => c.charCodeAt(0))],
          { type: "image/jpeg" },
        ),
        true,
      );
    }
    check(str(p.title).trim() && Array.isArray(p.tracks));
    lists.push({
      id: uid(),
      rev: uid(),
      created: date(p.created),
      time: date(p.time),
      title: p.title,
      description: str(p.description, 2000),
      folder: str(p.folder),
      pin: p.pin === true,
      cover: image,
      tracks: p.tracks.map(track),
    });
  }
  let likes = [],
    history = [],
    prefs = {};
  if (b.format === "pblibrary") {
    likes = b.likes.map((t) => ({ ...track(t), id: key(t) }));
    history = b.history.map((h) => {
      check(
        [h.seconds, h.position, h.length].every(
          (n) => Number.isFinite(n) && n >= 0 && n <= 86400,
        ),
      );
      return {
        id: uid(),
        track: track(h.track),
        time: date(h.time),
        seconds: h.seconds,
        position: h.position,
        length: h.length,
        skip: h.skip === true,
        replay: h.replay === true,
        playlist: str(h.playlist),
      };
    });
    const x = b.preferences;
    check(x && typeof x === "object" && !Array.isArray(x));
    for (const k of ["artists", "genres", "hidden", "disliked", "accepted"])
      if (k in x) prefs[k] = x[k].map((v) => str(v, 8192));
    for (const k of ["off", "noHistory", "list", "private"])
      if (k in x) {
        check(typeof x[k] === "boolean");
        prefs[k] = x[k];
      }
    for (const k of ["days", "remind"])
      if (k in x) {
        check(Number.isInteger(x[k]) && x[k] >= 0 && x[k] <= 3650);
        prefs[k] = x[k];
      }
  }
  return { lists, likes, history, prefs, full: b.format === "pblibrary" };
}
export function plan(data, existing, mode, conflict, prior = []) {
  const replace = mode === "Replace",
    ops = replace ? stores.map((n) => [n, null]) : [];
  const names = new Map(
    (replace ? [] : existing).map((p) => [norm(p.title), p]),
  );
  for (let p of data.lists) {
    const orig = p.title,
      old = names.get(norm(orig));
    if (old && conflict === "Skip") continue;
    if (old && conflict === "Overwrite") p = { ...p, id: old.id };
    else {
      let i = 2;
      while (names.has(norm(p.title)))
        p = { ...p, title: orig.slice(0, 182) + " (" + i++ + ")" };
    }
    names.set(norm(p.title), p);
    ops.push(["playlists", p]);
  }
  data.likes.forEach((t) => ops.push(["likedTracks", t]));
  const hkey = (h) => h.time + key(h.track),
    seen = new Set((replace ? [] : prior).map(hkey));
  data.history.forEach((h) => {
    if (!seen.has(hkey(h))) {
      ops.push(["listeningHistory", h]);
      seen.add(hkey(h));
    }
  });
  if (replace) ops.push(["settings", { id: "legacy" }]);
  return ops;
}
export function saveFile(text, name) {
  const blob = new Blob([text], { type: "application/octet-stream" });
  if (blob.size > limit) throw Error("Over 32 MB. Export smaller selections.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function extra(p, type) {
  const csv = (s) =>
    '"' + (/^[\s=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  if (type === "csv")
    return [
      "Title,Artist",
      ...p.tracks.map((t) => csv(t.title) + "," + csv(t.artist)),
    ].join("\r\n");
  if (type === "txt")
    return p.tracks
      .map((t) => [t.artist, t.title].filter(Boolean).join(" - "))
      .join("\n");
  if (type === "m3u")
    return [
      "#EXTM3U",
      ...p.tracks
        .filter((t) => t.videoId)
        .map((t) => "https://www.youtube.com/watch?v=" + t.videoId),
    ].join("\n");
  return pack([p], [], [], {}, true);
}
