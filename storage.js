import { identity } from "./identity.js";
import { migrate } from "./folders.js";
export const stores = [
  "shareKeys",
  "contributionKeys",
  "folders",
  "playlists",
  "likedTracks",
  "listeningHistory",
  "settings",
  "recommendations",
  "trash",
];
export const uid = () => crypto.randomUUID();
const databaseName = "PlaylistBridgeDB";
let db, channel;
export async function openDB(change) {
  db = await new Promise((resolve, reject) => {
    const r = indexedDB.open(databaseName, 5);
    r.onblocked = () =>
      reject(Error("Close other PlaylistBridge tabs and reload"));
    r.onerror = () => reject(r.error);
    r.onupgradeneeded = (e) => {
      for (const name of stores) {
        const s = r.result.objectStoreNames.contains(name)
          ? r.transaction.objectStore(name)
          : r.result.createObjectStore(name, { keyPath: "id" });
        if (!s.indexNames.contains("time")) s.createIndex("time", "time");
      }
      if (e.oldVersion < 3) migrate(r.transaction);
    };
    r.onsuccess = () => resolve(r.result);
  });
  db.onversionchange = () => db.close();
  for (const name of stores) {
    const s = db.transaction(name).objectStore(name);
    if (s.keyPath !== "id" || !s.indexNames.contains("time"))
      throw Error("Incompatible database. Preserve this browser profile.");
  }
  if (window.BroadcastChannel) {
    channel = new BroadcastChannel("pb3");
    channel.onmessage = (e) => change(e.data);
  } else
    addEventListener("storage", (e) => {
      if (e.key === "pb-sync") change(JSON.parse(e.newValue).names);
    });
  try {
    const old = JSON.parse(localStorage.getItem("pb_last_playlist"));
    if (!old && !(await get("settings", "legacy")))
      await write([["settings", { id: "legacy" }]]);
    if (
      old?.songs?.length &&
      !(await get("settings", "legacy")) &&
      old.songs.every((x) => typeof x === "string")
    ) {
      const p = {
        id: "listen-again",
        title: "Listen Again",
        description: "",
        folderId: null,
        cover: "Auto",
        created: Date.now(),
        time: Date.now(),
        tracks: old.songs.map((title) => ({
          ...identity({ title }),
          id: uid(),
          title,
          artist: "",
          duration: 0,
          genre: "",
          language: "",
          image: "",
          apple: "",
          videoId: "",
          time: Date.now(),
        })),
      };
      await write([
        ["settings", { id: "legacy" }],
        ...((await get("playlists", p.id)) ? [] : [["playlists", p]]),
      ]);
    }
  } catch (e) {
    console.warn("Original Listen Again data retained", e.name);
  }
}
function result(r) {
  return new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
export const get = (name, id) =>
  result(db.transaction(name).objectStore(name).get(id));
export const all = (name) =>
  result(db.transaction(name).objectStore(name).getAll());
export function write(ops, guards = []) {
  // Erasing history also revokes snapshots and stale writers in the same transaction.
  if (
    ops.some(
      ([n, v]) =>
        n === "listeningHistory" && (v === null || typeof v === "string"),
    )
  )
    ops = [
      ...ops,
      ["settings", { id: "match-v1", rev: uid(), entries: [] }],
      ["settings", { id: "community-history", rev: uid(), Explored: [] }],
    ];
  return new Promise((ok, no) => {
    const names = [...new Set([...ops, ...guards].map((x) => x[0]))];
    let pruning = ops.some(([n, v]) => n === "listeningHistory" && v?.before);
    if (pruning && !names.includes("settings")) names.push("settings");
    const tx = db.transaction(names, "readwrite");
    let failure;
    tx.onabort = () => no(failure || tx.error || Error("Write cancelled"));
    tx.oncomplete = () => {
      try {
        if (channel) channel.postMessage(names);
        else
          localStorage.setItem(
            "pb-sync",
            JSON.stringify({ names, nonce: uid() }),
          );
      } catch {}
      ok();
    };
    try {
      for (const [n, id, rev] of guards) {
        const req = tx.objectStore(n).get(id);
        req.onsuccess = () => {
          if (req.result?.rev !== rev) {
            failure = Error("Changed in another tab. Reopen and try again.");
            tx.abort();
          }
        };
      }
      for (const [n, v] of ops) {
        let s = tx.objectStore(n);
        if (v === null) s.clear();
        else if (typeof v === "string") s.delete(v);
        else if (v.before)
          s
            .index("time")
            .openKeyCursor(IDBKeyRange.upperBound(v.before, true)).onsuccess = (
            e,
          ) => {
            let c = e.target.result;
            if (c) {
              if (pruning && n === "listeningHistory") {
                pruning = false;
                tx.objectStore("settings").put({
                  id: "match-v1",
                  rev: uid(),
                  entries: [],
                });
              }
              s.delete(c.primaryKey);
              c.continue();
            }
          };
        else s.put(v);
      }
    } catch (e) {
      failure = e;
      tx.abort();
    }
  });
}

// The main page finishes migration before starting the analytics worker.
// Read all three inputs from one consistent transaction without a writer.
export async function analyticsSnapshot() {
  const r = indexedDB.open(databaseName);
  r.onupgradeneeded = () => r.transaction.abort();
  const connection = await result(r);
  try {
    const names = ["listeningHistory", "likedTracks", "playlists"];
    const tx = connection.transaction(names, "readonly");
    const [history, likes, lists] = await Promise.all(
      names.map((name) => result(tx.objectStore(name).getAll())),
    );
    return { history, likes, lists };
  } finally {
    connection.close();
  }
}
