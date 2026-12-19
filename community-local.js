import { get, openDB, write, uid, all } from "./storage.js";
import { canRecord } from "./privacy.js";
import { taste } from "./discovery.js";
import { dimensions, tags } from "./community.js";
import { el, button } from "./sharing-client.js";
import { norm } from "./music.js";
const id = "community-v1";
let connection;
export async function preferences() {
  await (connection ??= openDB(async (names) => {
    if (
      location.pathname.startsWith("/p/") ||
      location.pathname.startsWith("/f/")
    )
      return;
    if (
      names.some((n) =>
        ["settings", "listeningHistory", "playlists", "likedTracks"].includes(
          n,
        ),
      )
    )
      (await import("./music-identity.js")).invalidateIdentity();
  }));
  return (await get("settings", "prefs")) || {};
}
export async function feedback(action, key) {
  const prefs = await preferences();
  const result = {};
  for (const names of [["Bookmark", "Favourite", "Dismiss"], ["Explored"]]) {
    const history = names[0] === "Explored";
    const storeId = history ? "community-history" : id;
    const prior = await get("settings", storeId);
    const state = { id: storeId, rev: uid() };
    let changed = action === "clear";
    for (const name of names) {
      const old = prior?.[name] || [];
      let items = history
        ? old.filter(
            (x) => x.time > Date.now() - (prefs.retention || 30) * 86400000,
          )
        : old;
      if (old.length !== items.length) changed = true;
      if (action === "clear") items = [];
      if (action === name && (!history || canRecord(prefs))) {
        const rest = items.filter((x) => x.id !== key);
        if (rest.length === items.length || history)
          rest.unshift({ id: key, time: Date.now() });
        items = rest.slice(0, 100);
        changed = true;
      }
      state[name] = items;
      result[name] = items.map((x) => x.id);
    }
    if (changed)
      await write([["settings", state]], [["settings", storeId, prior?.rev]]);
  }
  return result;
}
export function actions(m, state, status, change) {
  const box = el("div");
  for (const name of ["Bookmark", "Favourite", "Dismiss"]) {
    const b = button(
      name,
      async () => change(await feedback(name, m.id)),
      status,
    );
    b.setAttribute("aria-pressed", String(!!state[name]?.includes(m.id)));
    box.append(b);
  }
  return box;
}
export async function interests(rows, state) {
  const p = await preferences();
  if (p.off || p.private || !p.initialized) return [];
  const { model } = taste(
    await all("playlists"),
    await all("likedTracks"),
    [],
    p,
  );
  const labels = new Set();
  if (canRecord(p)) {
    try {
      const { profileFor } = await import("./music-identity.js");
      const { current } = await profileFor(
        "30",
        undefined,
        AbortSignal.timeout(4000),
      );
      for (const x of [
        ...current.genres,
        ...current.languages,
        ...current.tags,
      ])
        if (x.count >= 2) labels.add(norm(x.label));
    } catch {
      /* Saved tracks and likes remain available without workers. */
    }
  }
  const codes = { English: "en", Hindi: "hi", Marathi: "mr" };
  return [
    ...Object.values(dimensions)
      .flat()
      .filter(
        (v) =>
          labels.has(norm(v)) ||
          labels.has(codes[v]) ||
          model.languages.get(codes[v]) > 0 ||
          model.languages.get(norm(v)) > 0 ||
          model.genres.get(norm(v)) > 0,
      ),
    ...rows
      .filter(
        (m) => state.Favourite.includes(m.id) && !state.Dismiss.includes(m.id),
      )
      .flatMap(tags),
  ];
}
export const byline = (m) =>
  el(
    "p",
    [
      m.details?.creator && "Self-selected label · " + m.details.creator,
      tags(m).length && "Publisher tags · " + tags(m).join(", "),
    ]
      .filter(Boolean)
      .join(" · "),
  );
