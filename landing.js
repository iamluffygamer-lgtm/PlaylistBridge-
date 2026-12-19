import {
  dimensions,
  reasons,
  tags,
  eligible,
  ranked,
  radioCandidates,
} from "./community.js";
import { feedback, actions, preferences, byline } from "./community-local.js";
import { allowed } from "./discovery.js";
import { search, unique } from "./music.js";
import { urlFor } from "./sharing-client.js";
import { api, el, link, button, shareLinks } from "./sharing-client.js";
import { remoteParts } from "./sharing.js";
import { all, write, uid } from "./storage.js";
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
function radio(songs) {
  const level = el("select", new Option("Close"), new Option("Explore"));
  const language = el(
    "select",
    new Option("Any language", ""),
    ...dimensions.language.map((v, i) => new Option(v, ["en", "hi", "mr"][i])),
  );
  const output = el("div");
  let offset = 0;
  return el(
    "details",
    el("summary", "Playlist radio"),
    el(
      "p",
      "Search Apple using public track and tag text. Explore favours other artists. Strict language filters require verified metadata, often unavailable.",
    ),
    el("label", "Discovery ", level),
    el("label", "Language ", language),
    btn("Generate or refine", async () => {
      output.replaceChildren();
      await api(route + "?revision=" + meta.revision);
      const prefs = await preferences();
      const seed = songs[offset++ % songs.length];
      const terms = [
        seed,
        level.value === "Explore" ? tags(meta)[0] : seed.split(" - ")[0],
      ];
      const pool = [];
      for (const term of new Set(terms.filter(Boolean)))
        pool.push(
          ...(await search(term, AbortSignal.timeout(16000), false, false)),
        );
      const mix = radioCandidates(
        unique(pool).filter((t) => allowed(t, prefs)),
        songs,
        level.value,
        language.value,
      );
      if (!mix.length) {
        output.append("No eligible recordings. Try another seed or language.");
        return;
      }
      const labels = mix.map((t) => t.artist + " - " + t.title);
      output.append(
        el("p", "Based on " + seed),
        ...labels.map((x) => el("p", x)),
        btn("Play mix", () => play(labels)),
        btn("Save mix", () => transfer(null, "mix", mix)),
        btn("Export mix", () => transfer(null, "export", mix)),
      );
    }),
    output,
  );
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
    eligible(meta) && radio(songs),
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
async function transfer(selection, mode, mix) {
  if (selection && !selection.size)
    throw Error("Choose at least one playlist.");
  request?.abort();
  const current = (request = new AbortController());
  const parts = mix
    ? [{ name: ("Radio · " + meta.name).slice(0, 200), cover: "Auto" }]
    : await remoteParts(
        meta,
        current.signal,
        selection,
        (i) =>
          (status.textContent =
            "Loading playlist " + i + " of " + meta.playlistCount),
      );
  if (mode === "play") return play(parts.flatMap((p) => p.songs));
  const single =
    !!mix || meta.kind === "playlist" || (selection && selection.size === 1);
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
    tracks:
      mix || p.songs.map((title) => track({ title, provenance: "shared" })),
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
  await preferences();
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
  const destination = el(
    "select",
    new Option("Library root", ""),
    ...folders.map((f) => new Option(f.name, f.id)),
  );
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
    single && el("label", "Save to folder ", destination),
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
        await api(route + "?revision=" + meta.revision);
        if (single && destination.value)
          for (const [kind, item] of ops)
            if (kind === "playlists") item.folderId = destination.value;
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
  const reason = el(
    "select",
    ...Object.entries(reasons).map(([k, v]) => new Option(v, k)),
  );
  root.replaceChildren(
    tile(meta),
    byline(meta),
    el("p", "Explicit content information unavailable."),
    el(
      "p",
      meta.visibility === "unlisted"
        ? "Unlisted · Anyone with the link can open this collection."
        : eligible(meta)
          ? "Public · Discoverable in Community"
          : "Public link",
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
    btn("Play collection", () => transfer(null, "play")),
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
    el("label", "Report reason ", reason),
    btn("Report abuse", async () => {
      if (confirm("Report this link for abuse?")) {
        await api(route + "/report", {
          method: "POST",
          body: { reason: reason.value },
        });
        status.textContent = "Report received.";
      }
    }),
  );
  await page();
  if (eligible(meta)) {
    const local = el("div"),
      related = el("div");
    const render = (s) =>
      local.replaceChildren(actions(meta, s, status, render));
    feedback("Explored", id)
      .then(render)
      .catch(() => local.append("Local feedback unavailable."));
    controls.append(
      local,
      link("Explore Community", "/community.html"),
      btn("Related playlists", async () => {
        related.replaceChildren();
        const fresh = await api(route + "?revision=" + meta.revision);
        if (!eligible(fresh)) throw Error("No longer listed");
        const { rows } = await api("community/explore");
        const state = await feedback().catch(() => ({ Dismiss: [] }));
        const results = ranked(
          rows.filter((m) => !state.Dismiss.includes(m.id)),
          "Related",
          Date.now(),
          tags(fresh),
          fresh,
        ).slice(0, 4);
        if (!results.length)
          related.append("No matching publisher tags in recent shares.");
        for (const { m, overlap } of results)
          related.append(
            el(
              "p",
              link(m.name, urlFor(m)),
              " · Shared tags " + overlap.join(", "),
            ),
          );
      }),
      related,
    );
  }
} catch (e) {
  root.replaceChildren(
    el("p", e.message),
    btn("Retry", () => location.reload()),
  );
} finally {
  root.removeAttribute("aria-busy");
}
