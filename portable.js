import { folderRecord } from "./folders.js";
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
function identifier(id) {
  check(
    typeof id === "string" &&
      /^(listen-again|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(
        id,
      ),
  );
  return id;
}
function song(t) {
  const { id, ...value } = track(t);
  return value;
}
export function pack(
  playlists,
  likes = [],
  history = [],
  prefs = {},
  single = false,
  folders = [],
  folderOnly = false,
) {
  const ids = new Set(playlists.map((p) => p.id));
  const included = folders.map(
    ({ id, name, description, cover, created, time, playlistIds }) => ({
      id,
      name,
      description,
      cover,
      created,
      time,
      playlistIds: playlistIds.filter((id) => ids.has(id)),
    }),
  );
  const { contribute, rev, id, ...preferences } = prefs;
  return JSON.stringify({
    format: single ? "pbplaylist" : folderOnly ? "pbfolder" : "pblibrary",
    version: 2,
    exported: Date.now(),
    folders: included,
    playlists: playlists.map(
      ({ id, title, description, cover, created, time, pin, tracks }) => ({
        id,
        title,
        description,
        cover,
        created,
        time,
        pin,
        tracks: tracks.map((t) => ({
          ...song(t),
          id:
            typeof t.id === "string" && /^[a-f0-9-]{36}$/i.test(t.id)
              ? t.id
              : uid(),
        })),
      }),
    ),
    ...(single || folderOnly
      ? {}
      : {
          likes: likes.map(song),
          history: history.filter((h) => !h.private).map(
            ({
              id,
              track,
              playlistId,
              unresolvedPlaylistId,
              playlist,
              time,
              seconds,
              position,
              length,
              skip,
              replay,
              completed,
            }) => ({
              id,
              track: song(track),
              playlistId: playlistId || null,
              unresolvedPlaylistId: unresolvedPlaylistId || null,
              playlist: playlist || "",
              time,
              seconds,
              position,
              length,
              skip,
              replay,
              completed,
            }),
          ),
          preferences,
        }),
  });
}
async function checkedCover(image) {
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
  return image;
}
export async function parse(file) {
  if (file.size > limit) throw Error("Backup exceeds 32 MB");
  const b = JSON.parse(await file.text(), (k, v) => {
    check(!["__proto__", "prototype", "constructor"].includes(k));
    return v;
  });
  check(["pbplaylist", "pblibrary", "pbfolder"].includes(b.format));
  const legacy = b.version === 1;
  if ((!legacy && b.version !== 2) || (legacy && b.format === "pbfolder"))
    throw Error("Unsupported backup version");
  date(b.exported);
  check(
    Array.isArray(b.playlists) &&
      (b.format !== "pbplaylist" || b.playlists.length === 1),
  );
  const lists = [],
    folders = [],
    names = new Map(),
    ids = new Set();
  function once(id, set = ids) {
    identifier(id);
    check(!set.has(id));
    set.add(id);
    return id;
  }

  for (const p of b.playlists) {
    const image = await checkedCover(p.cover);
    check(str(p.title).trim() && Array.isArray(p.tracks));
    const id = legacy ? uid() : once(p.id);
    if (legacy && str(p.folder).trim()) {
      if (!names.has(p.folder)) names.set(p.folder, folderRecord(p.folder));
      names.get(p.folder).playlistIds.push(id);
    }
    const occurrences = new Set();
    lists.push({
      id,
      rev: uid(),
      created: date(p.created),
      time: date(p.time),
      title: p.title,
      description: str(p.description, 2000),
      folderId: null,
      pin: p.pin === true,
      cover: image,
      tracks: p.tracks.map((t) =>
        legacy ? track(t) : { ...track(t), id: once(t.id, occurrences) },
      ),
    });
  }
  const byId = new Map(lists.map((p) => [p.id, p]));
  if (!legacy) check(Array.isArray(b.folders));
  for (const f of legacy ? names.values() : b.folders) {
    check(str(f.name).trim() && Array.isArray(f.playlistIds));
    const id = once(f.id);
    for (const ref of f.playlistIds) {
      const p = byId.get(identifier(ref));
      check(p && !p.folderId);
      p.folderId = id;
    }
    folders.push({
      ...folderRecord(f.name),
      id,
      description: str(f.description, 2000),
      cover: await checkedCover(f.cover),
      created: date(f.created),
      time: date(f.time),
      playlistIds: f.playlistIds,
    });
  }
  if (b.format === "pbfolder")
    check(folders.length === 1 && lists.every((p) => p.folderId));
  if (b.format === "pbplaylist")
    check(folders.length <= 1 && (!folders.length || lists[0].folderId));
  let likes = [],
    history = [],
    prefs = {};
  if (b.format === "pblibrary") {
    likes = b.likes.map((t) => ({ ...track(t), id: key(t) }));
    history = b.history.filter((h) => !h.private).map((h) => {
      check(
        [h.seconds, h.position, h.length].every(
          (n) => Number.isFinite(n) && n >= 0 && n <= 86400,
        ),
      );
      return {
        id: legacy ? uid() : once(h.id),
        playlistId:
          legacy || h.playlistId == null ? null : identifier(h.playlistId),
        unresolvedPlaylistId:
          legacy || h.unresolvedPlaylistId == null
            ? null
            : identifier(h.unresolvedPlaylistId),
        track: track(h.track),
        time: date(h.time),
        seconds: h.seconds,
        position: h.position,
        length: h.length,
        skip: h.skip === true,
        replay: h.replay === true,
        ...(typeof h.completed === "boolean" ? { completed: h.completed } : {}),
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
  return {
    folders,
    lists,
    likes,
    history,
    prefs,
    full: b.format === "pblibrary",
  };
}
export function plan(
  data,
  existing,
  mode,
  conflict,
  prior = [],
  currentFolders = [],
  reserved = [],
) {
  const replace = mode === "Replace",
    ops = replace
      ? stores
          .filter((n) => n !== "shareKeys" && n !== "contributionKeys")
          .map((n) => [n, null])
      : [];
  const remap = new Map(),
    folderMap = new Map();
  function resolve(incoming, current, field, kind) {
    const used = new Set((replace ? [] : current).map((x) => x.id)),
      names = new Map((replace ? [] : current).map((x) => [norm(x[field]), x]));
    if (!replace && kind === "playlists")
      for (const x of reserved) used.add(x.id);
    const matched = new Set();
    for (const item of incoming) {
      const map = kind === "folders" ? folderMap : remap;
      const original = item[field],
        old = replace ? null : names.get(norm(original));
      if (old && conflict === "Skip" && !matched.has(old.id)) {
        if (kind === "folders" || old.id === item.id) map.set(item.id, old.id);
        continue;
      }
      let id = item.id,
        name = original;
      if (old && conflict === "Overwrite" && !matched.has(old.id)) id = old.id;
      else {
        if (used.has(id)) id = uid();
        let i = 2;
        while (!replace && names.has(norm(name)))
          name = original.slice(0, 180) + " (" + i++ + ")";
      }
      const row = { ...item, id, [field]: name, rev: uid() };
      map.set(item.id, id);
      used.add(id);
      matched.add(id);
      if (kind === "folders") {
        const previous = currentFolders.find((f) => f.id === id);
        row.playlistIds = replace ? [] : [...(previous?.playlistIds || [])];
        row.shareId = replace ? null : previous?.shareId || null;
      } else row.folderId = folderMap.get(item.folderId) || null;
      names.set(norm(name), row);
      ops.push([kind, row]);
    }
  }
  resolve(data.folders || [], currentFolders, "name", "folders");
  resolve(data.lists, existing, "title", "playlists");
  const destinations = new Map(
    ops
      .filter(([n, v]) => n === "playlists" && v)
      .map(([, v]) => [v.id, v.folderId]),
  );
  for (const f of data.folders || []) {
    const id = folderMap.get(f.id);
    const refs = f.playlistIds
      .map((x) => remap.get(x))
      .filter((x) => x && destinations.get(x) === id);
    if (!refs.length) continue;
    let dest = ops.find(([n, v]) => n === "folders" && v?.id === id)?.[1];
    if (!dest) {
      dest = {
        ...currentFolders.find((x) => x.id === id),
        rev: uid(),
        time: Date.now(),
      };
      ops.push(["folders", dest]);
    }
    dest.playlistIds = [...new Set([...dest.playlistIds, ...refs])];
  }
  data.likes.forEach((t) => ops.push(["likedTracks", t]));
  const hkey = (h) => h.time + key(h.track),
    seen = new Set((replace ? [] : prior).map(hkey));
  data.history.forEach((h) => {
    if (!seen.has(hkey(h))) {
      ops.push([
        "listeningHistory",
        {
          ...h,
          id: replace ? h.id : uid(),
          playlistId: remap.get(h.playlistId) || null,
          unresolvedPlaylistId:
            h.unresolvedPlaylistId ||
            (!remap.has(h.playlistId) ? h.playlistId : null),
        },
      ]);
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
export function extra(p, type, folders = []) {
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
  return pack(
    [p],
    [],
    [],
    {},
    true,
    folders.filter((f) => f.id === p.folderId),
  );
}
