import { identity } from "./identity.js";
const uuid = () => crypto.randomUUID();
export function folderRecord(name) {
  return {
    id: uuid(),
    rev: uuid(),
    name,
    description: "",
    cover: "Auto",
    playlistIds: [],
    created: Date.now(),
    time: Date.now(),
    shareId: null,
  };
}
export function migrate(tx) {
  const byName = new Map();
  let remaining = 4;
  for (const name of [
    "playlists",
    "trash",
    "likedTracks",
    "listeningHistory",
  ]) {
    const request = tx.objectStore(name).openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        if (--remaining === 0)
          for (const f of byName.values()) tx.objectStore("folders").put(f);
        return;
      }
      const row = cursor.value;
      function enrich(t) {
        try {
          Object.assign(t, identity(t));
        } catch {
          /* Retain malformed legacy metadata unchanged. */
        }
      }
      if (name === "likedTracks") enrich(row);
      else if (name === "listeningHistory") enrich(row.track);
      else {
        row.tracks?.forEach(enrich);
        if (row.folder?.trim()) {
          let f = byName.get(row.folder);
          if (!f) {
            f = folderRecord(row.folder);
            byName.set(row.folder, f);
          }
          row.folderId = f.id;
          if (name === "playlists") f.playlistIds.push(row.id);
        }
        delete row.folder;
      }
      cursor.update(row);
      cursor.continue();
    };
  }
}
// Bind changes to both sides of a move in the same guarded write.
export function reconcile(ops, guards, folders, lists) {
  if (ops.some(([n, v]) => n === "folders" && v === null)) return;
  const before = new Map(lists.map((p) => [p.id, p]));
  const updated = new Map(folders.map((f) => [f.id, f]));
  for (const [n, v] of ops)
    if (n === "folders") {
      if (typeof v === "string") updated.delete(v);
      else updated.set(v.id, v);
    }
  const touched = new Set();
  function change(id, fn) {
    const f = updated.get(id);
    if (!f) return;
    updated.set(id, {
      ...f,
      playlistIds: fn(f.playlistIds),
      rev: uuid(),
      time: Date.now(),
    });
    touched.add(id);
  }
  for (const [n, v] of ops)
    if (n === "playlists" && v) {
      const id = typeof v === "string" ? v : v.id;
      const old = before.get(id)?.folderId;
      if (old === v.folderId) continue;
      if (old) change(old, (ids) => ids.filter((x) => x !== id));
      if (v.folderId) {
        if (!updated.has(v.folderId))
          throw Error("Folder changed. Reopen the library.");
        change(v.folderId, (ids) => (ids.includes(id) ? ids : [...ids, id]));
      }
    }
  for (const id of touched) {
    guards.push(["folders", id, folders.find((f) => f.id === id)?.rev]);
    ops.push(["folders", updated.get(id)]);
  }
}
