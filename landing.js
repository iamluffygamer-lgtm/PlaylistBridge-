import { api, el, link, button, engage, shareLinks } from "./sharing-client.js";
import { remoteParts } from "./sharing.js";
import { openDB, all, write, uid } from "./storage.js";
import { folderRecord, reconcile } from "./folders.js";
import { pack, parse, plan, saveFile } from "./portable.js";
import { track, norm } from "./music.js";
const root = document.querySelector("#shared"),
  id = root.dataset.id,
  route = "share/" + id;
const status = el("p"),
  grid = el("div"),
  controls = el("div"),
  choices = new Set();
let meta,
  cursor = "",
  db,
  request;
const btn = (name, fn) => button(name, fn, status);
const tile = (p) => {
  const t = el("span", Array.from(p.name)[0]);
  t.className = "tile " + p.cover;
  return t;
};
function play(songs, shuffle = false) {
  if (!songs.length) throw Error("No playable tracks. Try another playlist.");
  const queue = songs.slice();
  if (shuffle)
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
  sessionStorage.setItem("pbSharedQueue", JSON.stringify(queue));
  location.assign("/#play-share");
}
async function open(p, out) {
  const data = await api(
    route + "/playlist/" + p.id + "?revision=" + meta.revision,
  );
  const songs = data.songs;
  out.replaceChildren();
  if (!songs.length) {
    out.append("Empty playlist");
    return;
  }
  out.append(
    btn("Play", () => play(songs)),
    btn("Shuffle", () => play(songs, true)),
    el(
      "p",
      "Playback depends on availability. If a track is unsupported, open its search link.",
    ),
  );
  for (const [i, song] of songs.entries()) {
    const q = encodeURIComponent(song);
    out.append(
      el(
        "details",
        el("summary", song),
        btn("Play from here", () => play(songs.slice(i))),
        link("Spotify", "https://open.spotify.com/search/" + q),
        link("YouTube Music", "https://music.youtube.com/search?q=" + q),
      ),
    );
  }
}
async function transfer(selection, mode) {
  if (selection && !selection.size)
    throw Error("Choose at least one playlist.");
  request?.abort();
  const current = (request = new AbortController());
  const parts = await remoteParts(
    meta,
    current.signal,
    selection,
    (i) =>
      (status.textContent =
        "Loading playlist " + i + " of " + meta.playlistCount),
  );
  const single =
    meta.kind === "playlist" || (selection && selection.size === 1);
  const f = {
    ...folderRecord(meta.name),
    description: meta.publicDescription,
    cover: meta.cover,
  };
  const lists = parts.map((p) => ({
    id: uid(),
    title: p.name,
    description: single ? meta.publicDescription : "",
    created: meta.createdAt,
    time: meta.updatedAt,
    cover: p.cover,
    tracks: p.songs.map((title) => track({ title, provenance: "shared" })),
  }));
  f.playlistIds = lists.map((p) => p.id);
  const text = pack(lists, [], [], {}, single, single ? [] : [f], !single);
  if (mode === "export") {
    saveFile(
      text,
      single ? "PlaylistBridge.pbplaylist" : "PlaylistBridge.pbfolder",
    );
    return;
  }
  db ??= openDB(() => {});
  await db;
  const data = await parse(new Blob([text]));
  const existing = await all("playlists"),
    folders = await all("folders");
  const conflicts = lists.filter((p) =>
    existing.some((x) => norm(p.title) === norm(x.title)),
  ).length;
  const dialog = el("dialog"),
    select = el(
      "select",
      new Option("Keep both"),
      new Option("Skip"),
      new Option("Overwrite"),
    );
  select.setAttribute("aria-label", "Name conflicts");
  const result = el("p");
  dialog.append(
    el("h2", "Import to My Library"),
    el(
      "p",
      lists.length +
        " playlists · " +
        conflicts +
        " matching playlist names. " +
        (folders.some((x) => norm(x.name) === norm(f.name)) && !single
          ? "Folder name already exists."
          : ""),
    ),
    el("p", lists.map((p) => p.title).join(" · ")),
    el("label", "Name conflicts ", select),
    result,
    button(
      "Save locally",
      async () => {
        if (
          select.value === "Overwrite" &&
          !confirm("Overwrite matching playlists and folder details?")
        )
          return;
        const ops = plan(
          data,
          existing,
          "Merge",
          select.value,
          [],
          folders,
          await all("trash"),
        );
        if (!ops.length) throw Error("All selections skipped.");
        const guards = ops.map(([n, v]) => [
          n,
          v.id,
          (n === "folders" ? folders : existing).find((x) => x.id === v.id)
            ?.rev,
        ]);
        reconcile(ops, guards, folders, existing);
        await write(ops, guards);
        dialog.close();
        status.textContent = "Saved to My Library on this device.";
        engage(id, "imports");
      },
      result,
    ),
    btn("Cancel", () => dialog.close()),
  );
  dialog.onclose = () => dialog.remove();
  root.append(dialog);
  dialog.showModal();
}
const query = el("input");
query.placeholder = "Search playlists";
query.setAttribute("aria-label", query.placeholder);
query.oninput = () => {
  for (const n of grid.children)
    n.hidden = !norm(n.dataset.title).includes(norm(query.value));
};
async function page() {
  const data = await api(
    route + "/playlists?revision=" + meta.revision + "&cursor=" + cursor,
  );
  for (const p of data.rows) {
    const check = el("input");
    check.type = "checkbox";
    check.onchange = () =>
      check.checked ? choices.add(p.id) : choices.delete(p.id);
    const out = el("div");
    const item = el(
      "article",
      tile(p),
      el("label", check, p.name),
      el("p", p.count + " tracks"),
      btn("Open playlist", () => open(p, out)),
      btn("Save playlist", () => transfer(new Set([p.id]))),
      out,
    );
    item.dataset.title = p.name;
    grid.append(item);
  }
  cursor = data.cursor;
  more.hidden = !cursor;
  query.oninput();
}
const more = btn("More playlists", page);
root.setAttribute("aria-busy", "true");
try {
  meta = await api(route);
  root.replaceChildren(
    tile(meta),
    el(
      "p",
      meta.visibility === "unlisted"
        ? "Unlisted · Anyone with the link can open this collection."
        : "Public · Discoverable in Community",
    ),
    el(
      "p",
      meta.playlistCount +
        " playlists · " +
        meta.trackCount +
        " tracks · " +
        meta.uniqueCount +
        " unique entries · " +
        (meta.durationMinutes
          ? "About " + meta.durationMinutes + " minutes"
          : "Duration unavailable"),
    ),
    el(
      "p",
      "Published " +
        new Date(meta.createdAt).toLocaleDateString() +
        " · Updated " +
        new Date(meta.updatedAt).toLocaleDateString(),
    ),
    status,
  );
  if (!meta.playlistCount) root.append(el("p", "This collection is empty."));
  else
    controls.append(
      query,
      btn("Import selected", () => transfer(choices)),
    );
  controls.append(
    btn("Music Match", () => location.assign("/match.html")),
    btn("Import entire collection", () => transfer(null)),
    btn("Duplicate locally", () => transfer(null)),
    btn("Export collection", () => transfer(null, "export")),
    btn("Cancel loading", () => request?.abort()),
  );
  grid.className = "tilesGrid";
  root.append(
    controls,
    grid,
    more,
    shareLinks(meta),
    btn("Report abuse", async () => {
      if (confirm("Report this link for abuse?")) {
        await api(route + "/report", {
          method: "POST",
          body: { reason: "abuse" },
        });
        status.textContent = "Report received.";
      }
    }),
  );
  await page();
  engage(id, "opens");
} catch (e) {
  root.replaceChildren(
    el("p", e.message),
    btn("Retry", () => location.reload()),
  );
} finally {
  root.removeAttribute("aria-busy");
}
