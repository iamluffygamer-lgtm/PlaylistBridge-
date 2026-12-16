import { taxonomy } from "./classification.js";
import {
  community,
  combine,
  sequence,
  request,
  sample,
} from "./graph-client.js";
import {
  intelligenceUI,
  afterMusicEdit,
  pauseContributions,
  cancelContributions,
} from "./intelligence-client.js";
import { sharing } from "./sharing.js";
import { visibleTracks } from "./editor.js";
import { reconcile, folderRecord } from "./folders.js";
import { folderView } from "./folder-view.js";
import { recentPlaylists, historyTitle } from "./history.js";
let folders = [];
const folderName = (p) => folders.find((f) => f.id === p.folderId)?.name || "";
function openFolders() {
  folderView({
    folders,
    lists,
    view,
    field,
    row,
    btn,
    txt,
    node,
    select,
    artwork,
    safe,
    commit,
    version,
    create,
    edit,
    reopen: openFolders,
    publish,
  });
}
function destination(name, ops) {
  if (!name) return null;
  const existing = folders.find((f) => f.name === name);
  if (existing) return existing.id;
  const f = folderRecord(name);
  ops.push(["folders", f]);
  return f.id;
}
import { canRecord, switches } from "./privacy.js";
import { openDB, all, get, write, stores, uid } from "./storage.js";
import {
  key,
  norm,
  unique,
  track,
  search,
  rank,
  profile,
  art,
} from "./music.js";
const colors = ["Auto", "Iris", "Lagoon", "Ember"];
const portable = () => import("./portable.js");
const $ = (id) => document.getElementById(id),
  root = $("library"),
  P = "playlists",
  L = "likedTracks",
  H = "listeningHistory",
  S = "settings",
  T = "trash",
  R = "recommendations";
let lists = [],
  likes = [],
  historyRows = [],
  prefs = {},
  page,
  abort,
  timer,
  ready,
  undo = [],
  redo = [],
  current,
  loaded = 0;
const safe =
  (f) =>
  async (...args) => {
    try {
      return await f(...args);
    } catch (e) {
      if (e.name !== "AbortError")
        notice(
          e.name === "QuotaExceededError"
            ? "Storage full. Export a backup before freeing space."
            : e.message || "Could not save",
          true,
        );
    }
  };
function node(tag, cls, ...kids) {
  let n = document.createElement(tag);
  n.className = cls;
  n.append(...kids.filter((x) => x != null && x !== false));
  return n;
}
const row = (...a) => node("div", "line", ...a),
  txt = (s) => node("p", "", s),
  heading = (s) => node("h3", "", s);
function btn(title, f, cls = "") {
  let b = node("button", cls, title);
  b.onclick = safe(async (e) => {
    e.stopPropagation();
    b.disabled = true;
    try {
      await f(e);
    } finally {
      b.disabled = false;
    }
  });
  return b;
}
function field(label, value = "", type = "text", max = 200) {
  let n = node("input", "");
  n.type = type;
  n.placeholder = label;
  n.setAttribute("aria-label", label);
  n.maxLength = max;
  if (type === "checkbox") n.checked = value;
  else n.value = value;
  return n;
}
function select(label, values, initial) {
  let n = node("select", "");
  n.setAttribute("aria-label", label);
  for (let v of values)
    n.add(Array.isArray(v) ? new Option(v[1], v[0]) : new Option(v, v));
  if (initial !== undefined) n.value = initial;
  return n;
}
const label = (s, n) => node("label", "", n, " " + s),
  date = (n) => new Date(n).toLocaleDateString(),
  fresh = (ts) => ts.map((t) => ({ ...t, id: uid(), time: Date.now() }));
function notice(s, error = false) {
  let n = $("localStatus");
  n.textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (n.textContent = ""), error ? 9000 : 2600);
}
async function load() {
  let id = ++loaded;
  const values = await Promise.all([
    all(P),
    all(L),
    all(H),
    get(S, "prefs"),
    all("folders"),
  ]);
  if (id !== loaded) return;
  [lists, likes, historyRows, prefs, folders] = values;
  prefs = prefs || {};
  historyRows.sort((a, b) => b.time - a.time);
  syncLikes();
}
async function commit(ops, guards = [], msg = "Saved on this device") {
  notice("Saving…");
  reconcile(ops, guards, folders, lists);
  await write(ops, guards);
  await load();
  notice(msg);
}
async function settings(patch, ops = []) {
  const v = { ...prefs, ...patch, id: "prefs", rev: uid() };
  await commit([...ops, [S, v]], [[S, "prefs", prefs.rev]]);
}
function home() {
  abort?.abort();
  root.hidden = true;
  document.body.classList.remove("in-library");
  $("openLibrary").focus();
}
function view(name, ...kids) {
  abort?.abort();
  abort = new AbortController();
  page = name;
  document.body.classList.add("in-library");
  root.hidden = false;
  let nav = row(
    btn("← Home", home),
    ...[
      ["My Library", library],
      ["Liked Songs", liked],
      ["History", recent],
      ["Discover", () => discover()],
      ["Privacy & storage", privacy],
    ].map(([s, f]) => btn(s, f, name === s ? "primary" : "")),
  );
  let body = node("div", "shelf", nav, node("h2", "", name), ...kids);
  root.replaceChildren(body);
  root.scrollTop = 0;
  root.focus();
  return body;
}
function artwork(p) {
  let box = node(
    "div",
    "cover " + (colors.includes(p.cover) ? p.cover : "Auto"),
  );
  const images = colors.includes(p.cover)
    ? p.cover === "Auto"
      ? p.tracks
          .filter((t) => t.image)
          .slice(0, 4)
          .map((t) => t.image)
      : []
    : [p.cover];
  if (images.length === 4) box.classList.add("tiles");
  for (let src of images.length === 4 ? images : images.slice(0, 1)) {
    let i = new Image();
    i.alt = "";
    i.loading = "lazy";
    i.src = src;
    box.append(i);
  }
  if (!images.length) box.append("♫");
  return box;
}
const meta = (p) => {
  let s = p.tracks.reduce((n, t) => n + t.duration, 0);
  return (
    p.tracks.length +
    " tracks" +
    (s ? " · " + Math.round(s / 60) + " min known" : "")
  );
};
const targets = (skip) => [
  ["", "Choose playlist"],
  ...lists
    .filter((p) => p.id !== skip)
    .map((p) => [p.id, p.title + " / " + (folderName(p) || "Library")]),
];
const find = (id) => lists.find((p) => p.id === id);
const create = (title, tracks = []) => ({
  title,
  tracks: fresh(tracks),
  folderId: null,
  description: "",
  cover: "Auto",
  id: uid(),
  created: Date.now(),
  time: Date.now(),
});
function version(p) {
  return { ...p, time: Date.now(), rev: uid() };
}
async function save(p, ops = []) {
  await commit([...ops, [P, version(p)]], [[P, p.id, p.rev]]);
  edited(find(p.id));
  edit(find(p.id));
}
function form(p = create(""), add = false) {
  const name = field("Playlist name", p.title),
    desc = field("Description", p.description, "text", 2000),
    folder = field("Folder", folderName(p)),
    style = select(
      "Cover",
      [...colors, ...(colors.includes(p.cover) ? [] : ["Custom"])],
      colors.includes(p.cover) ? p.cover : "Custom",
    ),
    file = field("Upload artwork", "", "file"),
    target = select("Destination", targets());
  target.options[0].text = "New playlist";
  let image = p.cover,
    preview = artwork(p),
    box = row(preview, style, file);
  file.accept = "image/jpeg,image/png,image/webp";
  function show() {
    preview = artwork({
      ...p,
      cover: style.value === "Custom" ? image : style.value,
    });
    box.firstChild.replaceWith(preview);
  }
  style.onchange = show;
  file.onchange = safe(async () => {
    if (!file.files[0]) return;
    image = await (await portable()).cover(file.files[0]);
    if (![...style.options].some((o) => o.value === "Custom"))
      style.add(new Option("Custom", "Custom"));
    style.value = "Custom";
    show();
  });
  let details = node("div", "stack", name, desc, folder, box);
  target.onchange = () => (details.hidden = !!target.value);
  let options = node("datalist", "");
  options.id = "folders";
  folder.setAttribute("list", "folders");
  for (let f of folders.map((f) => f.name)) options.append(new Option(f, f));
  view(
    p.rev ? "Edit details" : "Save to Library",
    txt(meta(p) + " · Only in this browser"),
    add && target,
    options,
    details,
    row(
      btn(
        "Save",
        async () => {
          let old = find(target.value);
          if (old) return append(old, p.tracks);
          if (!name.value.trim()) throw Error("Enter a playlist name");
          const tracks = p.rev ? p.tracks : review([], p.tracks);
          const ops = [];
          await save(
            {
              ...p,
              title: name.value.trim(),
              description: desc.value,
              folderId: destination(folder.value.trim(), ops),
              cover: style.value === "Custom" ? image : style.value,
              tracks,
            },
            ops,
          );
        },
        "primary",
      ),
      btn("Cancel", library),
    ),
  );
}
function review(base, tracks) {
  const seen = new Set(base.map(key)),
    dups = [];
  const good = tracks.filter((t) => {
    if (seen.has(key(t))) {
      dups.push(t.title);
      return false;
    }
    seen.add(key(t));
    return true;
  });
  return dups.length &&
    confirm(
      "Skip " +
        dups.length +
        " duplicates? Cancel keeps all copies.\n" +
        dups.slice(0, 20).join("\n"),
    )
    ? good
    : tracks;
}
async function append(p, ts) {
  if (!p) throw Error("Choose a playlist first");
  await save({ ...p, tracks: p.tracks.concat(fresh(review(p.tracks, ts))) });
}
function filterBox(f) {
  let n = field("Search", "", "search"),
    id;
  n.oninput = () => {
    clearTimeout(id);
    id = setTimeout(() => f(norm(n.value)), 160);
  };
  return n;
}
const { mine, publish } = sharing({
  view,
  btn,
  field,
  select,
  row,
  txt,
  heading,
  node,
  notice,
  artwork,
  library,
  safe,
});
const intel = intelligenceUI({
  view,
  btn,
  txt,
  field,
  select,
  row,
  heading,
  node,
  label,
  notice,
  safe,
  targets,
  find,
  append,
  form,
  create,
  play,
  songRow,
  state: () => ({ prefs, lists, likes, historyRows, signal: abort.signal }),
});
function edited(p) {
  if (prefs.contribute && prefs.notice === 2 && !prefs.private)
    afterMusicEdit(p).catch(() =>
      notice("Music saved. Check Contributions for status.", true),
    );
}
function actions(label, ...items) {
  return node("details", "actions", node("summary", "", label), row(...items));
}
document.addEventListener("pb-track", event => {
  const t = event.detail;
  // Embed thumbnails can be displayed but only approved artwork is portable.
  $("nowLike")?.replaceChildren(heart({
    ...t,
    title: t.title || t.query,
    image: art(t.image),
    videoId: t.videoId || "",
  }));
});
function library() {
  const selected = new Set(),
    grid = node("div", prefs.list ? "stack" : "collection"),
    sort = select("Sort", ["Modified", "Created", "Name", "Songs"]),
    folder = select("Folder filter", [
      "All folders",
      ...folders.map((f) => [f.id, f.name]),
    ]);
  const chosen = () => lists.filter((p) => selected.has(p.id)),
    need = () => {
      if (!selected.size) throw Error("Select playlists first");
      return chosen();
    };
  let q = "";
  const body = view(
    "My Library",
    txt("Saved on this device. Export a backup to move your music."),
    row(
      btn("+ Create", () => form(), "primary"),
      btn("Folders", openFolders),
      actions("Manage", btn("Import", importer),
      btn("Backup", () => backup(selected.size ? chosen() : lists)),
      btn("Trash", trash),
      btn("My Shares", mine)),
    ),
  );
  if (
    prefs.remind &&
    Date.now() - (prefs.backup || 0) > prefs.remind * 86400000
  )
    body.append(txt("Backup due. Save a copy outside this browser."));
  body.classList.add("library-view");
  if (!lists.length) {
    body.append(
      heading("Your music. Your rules."),
      txt(
        "Create a playlist here or paste songs on Home and choose Save to Library. No accounts. No lock-in.",
      ),
      btn("Discover songs", () => discover()),
    );
    return;
  }
  const draw = () => {
    grid.replaceChildren();
    for (const p of lists
      .filter(
        (p) =>
          norm([p.title, p.description, folderName(p)].join(" ")).includes(q) &&
          (!folder.selectedIndex || p.folderId === folder.value),
      )
      .sort(
        (a, b) =>
          Number(!!b.pin) - Number(!!a.pin) ||
          [
            b.time - a.time,
            b.created - a.created,
            a.title.localeCompare(b.title),
            b.tracks.length - a.tracks.length,
          ][sort.selectedIndex],
      )) {
      let c = field("Select " + p.title, selected.has(p.id), "checkbox");
      c.onchange = () =>
        c.checked ? selected.add(p.id) : selected.delete(p.id);
      grid.append(
        node(
          "article",
          "album",
          artwork(p),
          node(
            "div",
            "grow",
            row(
              c,
              btn(p.title, () => edit(p), "title"),
              btn(p.pin ? "Unpin" : "Pin", async () => {
                await commit(
                  [[P, version({ ...p, pin: !p.pin })]],
                  [[P, p.id, p.rev]],
                );
                library();
              }),
            ),
            txt(meta(p) + " · " + (folderName(p) || "Library")),
            txt("Created " + date(p.created) + " · Updated " + date(p.time)),
          ),
        ),
      );
    }
  };
  sort.onchange = folder.onchange = draw;
  body.append(
    row(
      filterBox((s) => {
        q = s;
        draw();
      }),
      sort,
      folder,
      btn(prefs.list ? "Grid" : "List", async () => {
        await settings({ list: !prefs.list });
        library();
      }),
    ),
    node("div", "line bulk",
      btn("Share selected", () => publish("collection", need())),
      btn("Merge", () =>
        form(
          create(
            "Merged playlist",
            need().flatMap((p) => p.tracks),
          ),
        ),
      ),
      btn("Move to folder", async () => {
        let ps = need(),
          f = prompt("Create or enter a folder. Leave blank to unfile.");
        if (f === null) return;
        const ops = [],
          folderId = destination(f.trim().slice(0, 200), ops);
        await commit(
          [...ops, ...ps.map((p) => [P, version({ ...p, folderId })])],
          ps.map((p) => [P, p.id, p.rev]),
        );
        library();
      }),
      btn("Delete selected", () => remove(need())),
    ),
    grid,
  );
  draw();
}
async function remove(ps) {
  if (
    confirm(
      "Move " +
        ps.length +
        " playlists to trash? Published snapshots stay online until revoked in My Shares.",
    )
  ) {
    await commit(
      ps.flatMap((p) => [
        [P, p.id],
        [T, p],
      ]),
      ps.map((p) => [P, p.id, p.rev]),
    );
    library();
  }
}
async function trash() {
  let body = view("Trash"),
    rows = await all(T);
  if (!rows.length) body.append(txt("Trash is empty."));
  for (let p of rows)
    body.append(
      row(
        heading(p.title),
        btn("Restore", async () => {
          await commit(
            [
              [T, p.id],
              [
                P,
                version({ ...p, folderId: folderName(p) ? p.folderId : null }),
              ],
            ],
            [
              [T, p.id, p.rev],
              [P, p.id, undefined],
            ],
          );
          trash();
        }),
        btn("Delete forever", async () => {
          if (confirm("Permanently delete " + p.title + "?")) {
            await commit([[T, p.id]]);
            trash();
          }
        }),
      ),
    );
}
function play(ts, playlistId = null, start = 0) {
  if (!ts.length) throw Error("No songs to play");
  Player.init(
    ts.map((t, i) => ({
      ...t,
      query: t.artist + " " + t.title,
      playlistId,
      start: i ? 0 : start,
    })),
  );
}
function shuffle(ts) {
  let a = ts.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const isLiked = (t) => likes.some((x) => x.id === key(t));
function syncLikes() {
  document.querySelectorAll("[data-heart]").forEach((b) => {
    const on = likes.some((t) => t.id === b.dataset.heart);
    b.textContent = on ? "♥" : "♡";
    b.setAttribute("aria-pressed", on);
  });
}
function heart(t) {
  let b = btn(
    isLiked(t) ? "♥" : "♡",
    async () => {
      await commit([[L, isLiked(t) ? key(t) : { ...track(t), id: key(t) }]]);
      if (page === "Liked Songs" && !root.hidden) liked();
    },
    "heart",
  );
  b.dataset.heart = key(t);
  b.setAttribute("aria-label", "Like " + t.title);
  b.setAttribute("aria-pressed", isLiked(t));
  return b;
}
function songRow(t, action, ...controls) {
  const links = node("details", "", node("summary", "", "Open"));
  for (let platform of ["spotify", "youtube", "yt_music"]) {
    let a = node("a", "", platform);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.href = getSearchLink(t.artist + " " + t.title, platform);
    links.append(a);
  }
  return node(
    "article",
    "song",
    artwork({ cover: "Auto", tracks: [t] }),
    node(
      "div",
      "grow",
      btn("▶ " + t.title, action, "title"),
      txt(
        [
          t.artist,
          t.genre,
          t.duration
            ? Math.floor(t.duration / 60) +
              ":" +
              String(t.duration % 60).padStart(2, "0")
            : "",
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    ),
    ...(typeof controls[0] === "function"
      ? controls[0](heart(t), links)
      : [row(heart(t), ...controls, links)]),
  );
}
function exportMenu(p) {
  let type = select("Export format", [
    "pbplaylist",
    "json",
    "csv",
    "txt",
    ...(p.tracks.some((t) => t.videoId) ? ["m3u"] : []),
  ]);
  return row(
    type,
    btn("Export", async () => {
      const { saveFile, extra } = await portable();
      saveFile(extra(p, type.value, folders), "PlaylistBridge." + type.value);
      notice("Download started");
    }),
  );
}
function liked() {
  edit({ ...create("Liked Songs"), tracks: likes }, true);
}
function edit(p, isLikes = false, keep = false) {
  if (!keep) {
    undo = [];
    redo = [];
  }
  current = p;
  const ts = p.tracks,
    selected = new Set(),
    rows = node("div", "stack"),
    target = select("Copy destination", targets(p.id)),
    body = view(p.title);
  body.classList.add("record");
  let shown = ts,
    q = "",
    limit = 60,
    drag,
    sort = select("Sort tracks", [
      "Playlist order",
      "Title",
      "Artist",
      "Duration",
      "Date added",
    ]);
  const chosen = () => {
    let a = ts.filter((t) => selected.has(t.id));
    if (!a.length) throw Error("Select songs first");
    return a;
  };
  async function update(tracks, mode = "", extra = [], guards = []) {
    await commit(
      [[P, version({ ...p, tracks })], ...extra],
      [[P, p.id, p.rev], ...guards],
    );
    edited(find(p.id));
    if (mode === "undo") {
      undo.pop();
      redo.push(ts);
    } else if (mode === "redo") {
      redo.pop();
      undo.push(ts);
    } else {
      undo.push(ts);
      if (undo.length > 25) undo.shift();
      redo = [];
    }
    edit(find(p.id), false, true);
  }
  function move(i, j) {
    if (j < 0 || j >= ts.length || i === j) return;
    let a = ts.slice();
    a.splice(j, 0, ...a.splice(i, 1));
    return update(a);
  }
  function draw() {
    shown = visibleTracks(ts, q, sort.selectedIndex);
    rows.replaceChildren();
    const positions = new Map(ts.map((t, i) => [t, i]));
    shown.slice(0, limit).forEach((t, j) => {
      const i = positions.get(t),
        c = field("Select " + t.title, selected.has(t.id), "checkbox");
      c.onchange = () =>
        c.checked ? selected.add(t.id) : selected.delete(t.id);
      let r = songRow(
        t,
        () => play(shown.slice(j), p.id),
        (like, links) => {
          const tools = actions("Options",
            btn("Radio", () => discover([t], null, "Song Radio")),
            links,
          );
          tools.firstChild.setAttribute("aria-label", "Options for " + t.title);
          return [like, c, tools];
        },
      );
      if (!isLikes) {
        r.querySelector(".actions > .line").append(
          row(
            ...(sort.selectedIndex || q
              ? []
              : [
                  btn("↑", () => move(i, i - 1)),
                  btn("↓", () => move(i, i + 1)),
                ]),
            btn("Fix", () =>
              lookup(t.title + " " + t.artist, (x) =>
                update(ts.map((s) => (s === t ? { ...x, id: t.id } : s))),
              ),
            ),
            btn("Remove", () => update(ts.filter((s) => s !== t))),
          ),
        );
        r.draggable = !sort.selectedIndex && !q;
        r.ondragstart = (e) => {
          drag = i;
          e.dataTransfer.setData("text/plain", String(i));
        };
        r.ondragover = (e) => e.preventDefault();
        r.ondrop = safe((e) => {
          e.preventDefault();
          if (Number.isInteger(drag)) return move(drag, i);
        });
      }
      rows.append(r);
    });
    if (shown.length > limit)
      rows.append(
        btn("Show more", () => {
          limit += 60;
          draw();
        }),
      );
    if (!shown.length)
      rows.append(
        txt(
          ts.length
            ? "No matching songs."
            : "No songs yet. Search for music or like a track from Home.",
        ),
      );
  }
  sort.onchange = draw;
  body.append(
    row(
      artwork(p),
      node(
        "div",
        "grow",
        txt(p.description || ""),
        txt(meta(p)),
        row(
          btn("▶ Play", () => play(shown, p.id), "primary"),
          btn("Shuffle", () => play(shuffle(shown), p.id)),
          btn("Playlist Radio", () => discover(ts, null, "Playlist Radio")),
        ),
      ),
    ),
  );
  if (!isLikes) {
    const size = select("Extend by", ["5", "10", "25", "50"]),
      dups = ts.length - unique(ts).length;
    body.append(
      node("div", "line playlist-actions",
        btn("+ Search", () => lookup("", (x) => append(p, [x]))),
        btn("Edit details", () => form(p)),
        btn("Share playlist", () => publish("playlist", [p])),
        actions("More", btn("Contribute", () => intel.preview(p)),
        btn("Duplicate", () =>
          form({
            ...p,
            ...create((p.title + " copy").slice(0, 200), ts),
            rev: undefined,
            cover: p.cover,
            description: p.description,
            folderId: p.folderId,
          }),
        ),
        btn("Delete", () => remove([p]))),
        undo.length ? btn("Undo", () => update(undo.at(-1), "undo")) : null,
        redo.length ? btn("Redo", () => update(redo.at(-1), "redo")) : null,
        dups
          ? btn(
              "Remove " + dups + " duplicates",
              () => confirm("Keep only first copies?") && update(unique(ts)),
            )
          : null,
      ),
      actions("Recommendations",
        size,
        btn("Smart Extend", () => discover(ts, p, "Smart Extend", +size.value)),
        btn("Smart Shuffle", () =>
          discover(ts, p, "Smart Shuffle", +size.value),
        ),
      ),
    );
  }
  body.append(
    actions("Organize & export", exportMenu(p),
    row(
      filterBox((s) => {
        q = s;
        draw();
      }),
      sort,
      btn("Select results", () => {
        shown.forEach((t) => selected.add(t.id));
        draw();
      }),
      target,
      btn("Copy", () => append(find(target.value), chosen())),
      !isLikes &&
        btn("Move", async () => {
          const dest = find(target.value),
            a = chosen();
          if (!dest) throw Error("Choose a playlist first");
          if (!confirm("Move " + a.length + " songs to " + dest.title + "?"))
            return;
          await commit(
            [
              [P, version({ ...dest, tracks: dest.tracks.concat(a) })],
              [
                P,
                version({
                  ...p,
                  tracks: ts.filter((t) => !selected.has(t.id)),
                }),
              ],
            ],
            [
              [P, p.id, p.rev],
              [P, dest.id, dest.rev],
            ],
          );
          edit(find(p.id));
        }),
      !isLikes &&
        btn("Remove selected", () => {
          chosen();
          return update(ts.filter((t) => !selected.has(t.id)));
        }),
    )),
    rows,
  );
  const toolbar = body.querySelector(".playlist-actions");
  if (!isLikes && toolbar) toolbar.append(...body.querySelectorAll(":scope > .actions"));
  draw();
}
function lookup(initial, choose) {
  const input = field("Song or artist", initial),
    out = node("div", "stack");
  async function run() {
    abort.abort();
    abort = new AbortController();
    let signal = abort.signal;
    out.replaceChildren(txt("Searching Apple Music…"));
    try {
      const results = await search(input.value, signal, false, !prefs.private);
      if (signal.aborted) return;
      out.replaceChildren(
        ...results.map((t) =>
          songRow(
            t,
            () => play([t]),
            btn("Choose", () => choose(t)),
          ),
        ),
      );
      if (!results.length) out.append(txt("No matches. Try another title."));
    } catch {
      if (!signal.aborted)
        out.replaceChildren(txt("Search unavailable. Try again later."));
    }
  }
  view(
    "Find a match",
    row(
      input,
      btn("Search", run, "primary"),
      btn("Back", () => edit(current)),
    ),
    out,
  );
  input.onkeydown = (e) => {
    if (e.key === "Enter") run();
  };
  input.focus();
  if (initial) run();
}
async function discover(
  seed = [],
  dest = null,
  mode = "For You",
  count = 25,
  refresh = false,
  options = null,
  previous = [],
) {
  let body = view("Discover"),
    signal = abort.signal;
  const artists = field(
      "Artists, separated by commas",
      prefs.off ? "" : prefs.artists?.join(", ") || "",
    ),
    genres = field(
      "Genres, separated by commas",
      prefs.off ? "" : prefs.genres?.join(", ") || "",
    );
  const split = (n) =>
    n.value
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  const again = (m = mode, r = false) =>
    discover(seed, dest, m, count, r, options, previous);
  const context = seed.length
    ? "From " +
      seed[0].title +
      (seed.length > 1 ? " and " + (seed.length - 1) + " more" : "")
    : "";
  body.append(
    heading(mode),
    txt(
      context ||
        "Your preferences stay here. Individual artist or genre searches go to Apple via Netlify.",
    ),
    row(
      btn("For You", () => discover()),
      btn("Community discovery", intel.discover),
      btn("Discover Daily", () => again("Discover Daily")),
      btn("Similar Artists", () => again("Similar Artists")),
      btn("Surprise Me", () => again("Surprise Me")),
      btn("Refresh", () => again(mode, true)),
    ),
  );
  if (!prefs.off)
    body.append(
      row(
        artists,
        genres,
        btn("Save preferences", async () => {
          await settings({ artists: split(artists), genres: split(genres) });
          again();
        }),
      ),
    );
  else
    body.append(
      txt(
        "Personalization is off. Choose a song or playlist for contextual radio.",
      ),
    );
  if (!seed.length && cards().length)
    body.append(
      btn("Use current results", () =>
        discover(cards(), null, "Playlist Radio"),
      ),
    );
  if (dest) body.append(btn("Back to " + dest.title, () => edit(dest)));
  // Context determines which artists we send. Personal signals only rank their matches.
  const contextProfile = profile(seed, [], [], [], { off: true });
  let model = profile(seed, lists, likes, historyRows, prefs),
    source = seed.length ? contextProfile : model,
    sorted = (m) =>
      [...m]
        .filter(([, s]) => s > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([a]) => a);
  let a = sorted(source.artists).filter((x) => !prefs.hidden?.includes(x)),
    g = sorted(source.genres);
  let terms =
    mode === "Similar Artists"
      ? g.slice(0, 2)
      : [...a.slice(0, 2), ...g.slice(0, 1)];
  if (!terms.length) {
    body.append(
      txt(
        mode === "Similar Artists"
          ? "No genre information available for comparison."
          : "Choose an artist or genre above, or skip setup and browse these non-personalized searches.",
      ),
      row(
        ...["Jazz", "Indie rock", "Pop", "Classical"].map((s) =>
          btn(s, () =>
            discover([{ artist: "", title: s, genre: s }], null, "Browse " + s),
          ),
        ),
      ),
    );
    return;
  }
  const status = txt("Finding songs…");
  status.className = "loading";
  body.append(status);
  const pool = [];
  let data = { groups: [] };
  if (seed.length && !prefs.private) {
    const flags =
      options?.flags ||
      (await request("graph/status", signal).catch(() => null));
    if (signal.aborted) return;
    if (flags?.explorer)
      body.append(
        btn("Graph Explorer", async () => {
          const container = view("Graph Explorer"),
            target = select("Destination playlist", targets(), dest?.id || "");
          const stop = abort.signal;
          container.append(
            target,
            txt(
              "Explore the first song or search by exact credits. Lookups send song IDs.",
            ),
          );
          const { explorer } = await import("./graph-view.js");
          if (!stop.aborted)
            await explorer({
              seed: seed[0],
              flags,
              signal: stop,
              body: container,
              btn,
              field,
              select,
              node,
              row,
              txt,
              songRow,
              play,
              add: (t) => accept(find(target.value), [t]),
            });
        }),
      );
    if (flags?.recommend) {
      const category = select(
        "Community context",
        [["", "Any context"], ...taxonomy.map((c) => [c.id, c.name])],
        options?.category || "",
      );
      const style = select(
        "Discovery mode",
        [
          "Stay in the vibe",
          "Explore more",
          ...(flags.gems ? ["Hidden gems"] : []),
          "Change direction",
        ],
        options?.style || "Stay in the vibe",
      );
      const language = field("Verified language code", options?.language || "");
      const confidence = select(
        "Minimum confidence",
        [
          ["0", "All published"],
          ["0.4", "40% support score"],
          ["0.6", "60% support score"],
        ],
        options?.confidence || "0",
      );
      body.append(
        txt(
          "Community lookup sends only these song IDs and selected filters. Hidden gems use PlaylistBridge popularity.",
        ),
        txt(
          sample(seed)
            .map((t) => t.title)
            .join(" · "),
        ),
        row(
          category,
          style,
          language,
          confidence,
          btn("Similar Songs", () =>
            discover(seed, dest, mode, count, true, {
              flags,
              category: category.value,
              style: style.value,
              language: language.value.trim(),
              confidence: confidence.value,
            }),
          ),
        ),
      );
      if (options) {
        data = await community(seed, signal, options).catch(() => ({
          groups: [],
          state: "unavailable",
        }));
        if (signal.aborted) return;
        pool.push(
          ...combine(
            data,
            options,
            model,
            new Set([...lists.flatMap((p) => p.tracks), ...likes].map(key)),
          ),
        );
        if (seed.length > 1 && data.groups.length) {
          const covered = data.groups.filter((g) => g.rows.length).length;
          const links = data.groups.filter((g) =>
            g.rows.some((e) => data.groups.some((x) => x.seed?.id === e.id)),
          ).length;
          body.append(
            txt(
              "Sample coverage · " +
                covered +
                " of " +
                data.groups.length +
                " seeds have results. " +
                links +
                " have links within this sample. Missing links are unknown.",
            ),
          );
        }
        if (data.state !== "ready")
          body.append(
            txt(
              "Community graph · " +
                data.state +
                ". No reliable match for this request.",
            ),
          );
        if (data.groups.some((g) => g.fallback))
          body.append(
            txt("Limited category evidence. Showing general connections too."),
          );
      }
    }
  }
  for (let term of new Set(
    options?.style === "Hidden gems" || options?.language ? [] : terms,
  )) {
    if (signal.aborted) return;
    try {
      pool.push(
        ...(await search(term, signal, refresh, !prefs.private && !prefs.off)),
      );
    } catch {}
  }
  if (signal.aborted) return;
  status.remove();
  let results = rank(
    seed.length
      ? pool.filter(
          (t) =>
            t.graphBonus ||
            contextProfile.artists.has(norm(t.artist)) ||
            contextProfile.genres.has(norm(t.genre)),
        )
      : pool,
    model,
    [
      ...seed,
      ...previous,
      ...(prefs.off ? [] : [...lists.flatMap((p) => p.tracks), ...likes]),
    ],
    prefs,
    mode === "Discover Daily" ? new Date().toISOString().slice(0, 10) : "",
    mode === "Similar Artists",
  );
  if (mode === "Surprise Me") results = shuffle(results).slice(0, 1);
  results = results.slice(0, count);
  if (options?.style === "Change direction")
    results.sort(
      (a, b) =>
        Number(a.reason.startsWith("Community category")) -
        Number(b.reason.startsWith("Community category")),
    );
  results = results.map(
    ({ t: { graphBonus, graphReason, ...t }, ...rest }) => ({ t, ...rest }),
  );
  if (!results.length) {
    if (mode === "Smart Shuffle")
      body.append(
        btn("Play existing tracks", () =>
          play(sequence(shuffle(seed), data.groups, model), dest.id),
        ),
      );
    body.append(
      txt(
        "No verified matches available. Try a different artist or refresh later.",
      ),
    );
    return;
  }
  const ts = results.map((r) => r.t),
    target = select("Add recommendations to", targets(), dest?.id || "");
  async function accept(p, songs) {
    if (!p) throw Error("Choose a playlist");
    const ops = [
      [
        P,
        version({
          ...p,
          tracks: p.tracks.concat(fresh(review(p.tracks, songs))),
        }),
      ],
    ];
    if (prefs.off || prefs.private) await commit(ops, [[P, p.id, p.rev]]);
    else
      await commit(
        [
          ...ops,
          [
            S,
            {
              ...prefs,
              id: "prefs",
              rev: uid(),
              accepted: [
                ...(prefs.accepted || []),
                ...songs.map((t) => t.artist),
              ].slice(-200),
            },
          ],
        ],
        [
          [P, p.id, p.rev],
          [S, "prefs", prefs.rev],
        ],
      );
    edited(find(p.id));
    edit(find(p.id));
  }
  body.append(
    heading("Recommended Songs · " + ts.length),
    row(
      btn("▶ Play radio", () => play(ts), "primary"),
      target,
      btn("Add all " + ts.length, () => accept(find(target.value), ts)),
      btn("Save as new", () => form(create(mode, ts))),
      btn("Next songs", () =>
        discover(
          seed,
          dest,
          mode,
          count,
          true,
          options,
          [...previous, ...ts].slice(-250),
        ),
      ),
    ),
  );
  if (mode === "Smart Shuffle") {
    const intensity = select(
      "Discovery intensity",
      [
        ["0", "Existing only"],
        ["5", "Up to 5 new"],
        ["10", "Up to 10 new"],
        ["50", "All suggestions"],
      ],
      "50",
    );
    body.append(
      row(
        intensity,
        btn("Play shuffled mix", () =>
          play(
            sequence(
              shuffle(seed.concat(ts.slice(0, +intensity.value))),
              data.groups,
              model,
            ),
            dest.id,
          ),
        ),
      ),
    );
  }
  for (const { t, reason } of results) {
    let item = node(
      "section",
      "result",
      txt(reason),
      songRow(
        t,
        () => play([t]),
        btn("Add", () => accept(find(target.value), [t])),
        btn("More like this", () => discover([t], null, "Song Radio")),
        btn("Not interested", async () => {
          await settings({ disliked: [...(prefs.disliked || []), key(t)] });
          again();
        }),
        btn("Hide artist", async () => {
          await settings({ hidden: [...(prefs.hidden || []), norm(t.artist)] });
          again();
        }),
      ),
    );
    body.append(item);
  }
}
async function recent() {
  historyRows = (await all(H)).sort((a, b) => b.time - a.time);
  const out = node("div", "stack"),
    body = view(
      "History",
      txt(
        prefs.private || prefs.noHistory
          ? "Recording paused"
          : "Only observed in-app playback is recorded.",
      ),
    );
  body.append(
    row(
      ...recentPlaylists(historyRows, lists).map((p) =>
        btn(p.title, () => edit(p)),
      ),
    ),
  );
  let limit = 60,
    q = "";
  function draw() {
    out.replaceChildren();
    let matches = historyRows.filter((h) =>
      norm(
        [h.track.title, h.track.artist, historyTitle(h, lists)].join(" "),
      ).includes(q),
    );
    for (let h of matches.slice(0, limit))
      out.append(
        txt(
          new Date(h.time).toLocaleString() +
            " · " +
            Math.floor(h.seconds) +
            "s " +
            (h.length
              ? Math.min(100, Math.floor((100 * h.seconds) / h.length)) + "%"
              : "") +
            (h.skip ? " · Skipped" : "") +
            (h.replay ? " · Replay" : ""),
        ),
        songRow(
          h.track,
          () => play([h.track]),
          btn("Continue", () => play([h.track], h.playlistId, h.position)),
          btn("Delete", async () => {
            await commit([[H, h.id]]);
            recent();
          }),
        ),
      );
    if (matches.length > limit)
      out.append(
        btn("Show more", () => {
          limit += 60;
          draw();
        }),
      );
    if (!matches.length) out.append(txt("No recent listens."));
  }
  body.append(
    row(
      filterBox((s) => {
        q = s;
        draw();
      }),
      btn("Clear history", () => clearHistory(recent)),
    ),
    out,
  );
  draw();
}
async function clearHistory(next) {
  if (confirm("Erase all listening activity?")) {
    window.stopLogging?.();
    await commit([[H, null]]);
    next();
  }
}
function backup(ps = lists) {
  let chosen = new Set(ps),
    checks = lists.map((p) => {
      let n = field(p.title, chosen.has(p), "checkbox");
      n.onchange = () => (n.checked ? chosen.add(p) : chosen.delete(p));
      return label(p.title, n);
    });
  const h = field("History", false, "checkbox"),
    s = field("Settings", false, "checkbox"),
    taste = field("Taste", false, "checkbox");
  view(
    "Backup",
    txt(
      "Save outside this browser. Files contain readable personal data. Liked songs are included. Trash and search cache are excluded.",
    ),
    row(
      label("Listening history", h),
      label("Preferences", s),
      label("Taste & feedback", taste),
    ),
    ...checks,
    btn(
      "Download backup",
      () => download([...chosen], h.checked, s.checked, taste.checked),
      "primary",
    ),
  );
}
async function download(ps = lists, h = true, s = true, taste = true) {
  let options = {};
  for (let k of [
    ...(s ? ["days", "remind", "list", "private", "off", "noHistory"] : []),
    ...(taste ? ["artists", "genres", "hidden", "disliked", "accepted"] : []),
  ])
    if (k in prefs) options[k] = prefs[k];
  const { saveFile, pack } = await portable();
  saveFile(
    pack(
      ps,
      likes,
      h ? await all(H) : [],
      options,
      false,
      folders.filter(
        (f) =>
          ps.length === lists.length || ps.some((p) => p.folderId === f.id),
      ),
    ),
    "PlaylistBridge.pblibrary",
  );
  if (ps.length === lists.length) await settings({ backup: Date.now() });
  notice("Backup download started. Verify the file before clearing data.");
}
function importer() {
  const f = field("Choose backup", "", "file");
  f.accept = ".pbplaylist,.pblibrary,.pbfolder,.json";
  const zone = node(
      "div",
      "drop",
      txt(
        "Drop a .pbplaylist, .pblibrary or PlaylistBridge JSON file here · 32 MB maximum",
      ),
      f,
    ),
    out = node("div", "stack");
  view("Import", zone, out);
  let seq = 0;
  const read = safe(async (file) => {
    let id = ++seq;
    out.replaceChildren();
    const { parse, plan } = await portable();
    const data = await parse(file);
    if (id !== seq) return;
    const selected = new Set(data.lists),
      conflict = select("Same name", ["Skip", "Keep both", "Overwrite"]),
      mode = select(
        "Import mode",
        data.full ? ["Merge", "Replace"] : ["Merge"],
      );
    const likeOnly = field("Import as liked", false, "checkbox");
    out.append(
      heading(
        data.lists.length +
          " playlists · " +
          data.lists.reduce((n, p) => n + p.tracks.length, 0) +
          " tracks · " +
          data.likes.length +
          " likes · " +
          data.history.length +
          " listens",
      ),
      txt(
        "Matching playlist and folder names · Skip reuses existing folders. Overwrite retains other members.",
      ),
      ...data.folders.map((f) =>
        txt(
          "Folder · " +
            f.name +
            (folders.some((x) => norm(x.name) === norm(f.name))
              ? " · Name conflict"
              : ""),
        ),
      ),
      row(conflict, mode),
    );
    if (!data.full)
      out.append(label("Import tracks as Liked Songs only", likeOnly));
    for (let p of data.lists) {
      let c = field(p.title, true, "checkbox");
      c.onchange = () => (c.checked ? selected.add(p) : selected.delete(p));
      out.append(
        label(
          p.title +
            " · " +
            meta(p) +
            (lists.some((x) => norm(x.title) === norm(p.title))
              ? " · Name conflict"
              : "") +
            " · " +
            (p.tracks.length - unique(p.tracks).length) +
            " duplicates",
          c,
        ),
      );
    }
    out.append(
      txt(
        "Merge retains your settings. Replace clears all local collections and restores included settings.",
      ),
      row(
        btn("Back up first", () => download()),
        btn(
          "Import selected",
          async () => {
            const replace = mode.value === "Replace";
            if (
              (replace || conflict.value === "Overwrite") &&
              !confirm(
                replace
                  ? "Erase this library including trash, likes and history and replace with selected data?"
                  : "Overwrite all matching playlists?",
              )
            )
              return;
            let d = { ...data, lists: [...selected] };
            if (likeOnly.checked) {
              d.likes = d.lists.flatMap((p) =>
                p.tracks.map((t) => ({ ...t, id: key(t) })),
              );
              d.lists = [];
              d.folders = [];
            }
            const ops = plan(
              d,
              lists,
              mode.value,
              conflict.value,
              await all(H),
              folders,
              await all(T),
            );
            if (!ops.length)
              throw Error(
                "Nothing to import. Check selections or name conflicts.",
              );
            if (replace) {
              window.stopLogging?.();
              ops.push([
                S,
                { ...data.prefs, initialized: true, id: "prefs", rev: uid() },
              ]);
            }
            await commit(
              ops,
              ops
                .filter(([n, v]) => v && (n === P || n === "folders"))
                .map(([n, v]) => [
                  n,
                  v.id,
                  (n === P ? lists : folders).find((x) => x.id === v.id)?.rev,
                ]),
              "Import complete",
            );
            if (replace) {
              localStorage.removeItem("pb_last_playlist");
              location.replace("/");
              return;
            }
            library();
          },
          "primary",
        ),
      ),
    );
  });
  f.onchange = () => f.files[0] && read(f.files[0]);
  zone.ondragover = (e) => e.preventDefault();
  zone.ondrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files[0]) read(e.dataTransfer.files[0]);
  };
}
async function privacy() {
  const body = view(
    "Privacy & storage",
    txt(
      "Your library stays in this browser. Clearing site data or leaving incognito can erase it. Persistence is not guaranteed. Export and import to change devices. Online playback and search send individual queries to external services. Public links and Community posts are public.",
    ),
  );
  const estimate = await navigator.storage?.estimate?.(),
    persistent = await navigator.storage?.persisted?.(),
    cache = await all(R),
    trash = await all(T);
  const size = (n) =>
      n == null ? "Unknown" : (n / 1048576).toFixed(2) + " MB",
    bytes = (x) => size(new Blob([JSON.stringify(x)]).size);
  body.append(
    heading(size(estimate?.usage) + " used of " + size(estimate?.quota)),
    txt(
      "Persistent storage · " +
        (persistent === undefined
          ? "Unknown"
          : persistent
            ? "Granted"
            : "Not granted"),
    ),
    txt(
      lists.length +
        " playlists · " +
        likes.length +
        " likes · " +
        (await all(H)).length +
        " listens · " +
        cache.reduce((n, v) => n + v.tracks.length, 0) +
        " cached tracks",
    ),
    txt(
      "Covers " +
        bytes(lists.concat(trash, folders).map((p) => p.cover)) +
        " · Search cache " +
        bytes(cache),
    ),
    txt(
      "Last library download · " +
        (prefs.backup ? new Date(prefs.backup).toLocaleString() : "None"),
    ),
    row(
      btn("Full backup", () => download(), "primary"),
      btn("Backup options", () => backup()),
      btn("Folders", openFolders),
      btn("Import", importer),
      navigator.storage?.persist &&
        btn("Request persistence", async () => {
          await navigator.storage.persist();
          privacy();
        }),
    ),
  );
  body.append(btn("Contributions", intel.contributions));
  for (const [k, s] of switches) {
    const c = field(
      s,
      !!prefs[k] && (k !== "contribute" || prefs.notice === 2),
      "checkbox",
    );
    c.onchange = safe(async () => {
      window.stopLogging?.();
      try {
        if (
          (k === "contribute" && !c.checked) ||
          (k === "private" && c.checked)
        )
          cancelContributions();
        await settings({
          [k]: c.checked,
          ...(k === "contribute" ? { notice: c.checked ? 2 : 0 } : {}),
        });
        if (k === "contribute" && !c.checked) await pauseContributions();
      } finally {
        privacy();
      }
    });
    body.append(label(s, c));
  }
  for (const [k, s] of [
    ["days", "Retain history"],
    ["remind", "Backup reminder"],
  ]) {
    let n = select(
      s,
      [
        ["0", k === "days" ? "Forever" : "Off"],
        ...["7", "30", "90", "365"].map((d) => [d, d + " days"]),
      ],
      String(prefs[k] || 0),
    );
    n.onchange = safe(async () => {
      if (k === "days" && +n.value && !confirm("Delete older listens now?"))
        return privacy();
      await settings({ [k]: +n.value });
      await prune();
      privacy();
    });
    body.append(row(s, n));
  }
  function danger(s, f) {
    return btn(s, async () => {
      if (confirm(s + "? This cannot be undone.")) {
        await f();
        privacy();
      }
    });
  }
  body.append(
    row(
      btn("Clear history", () => clearHistory(privacy)),
      danger("Reset taste & recommendations", () =>
        settings(
          { artists: [], genres: [], hidden: [], disliked: [], accepted: [] },
          [[R, null]],
        ),
      ),
      danger("Clear search cache", () => commit([[R, null]])),
      danger("Clear trash artwork", () =>
        commit(
          trash
            .map((p) => [T, { ...p, cover: "Auto" }])
            .concat([[S, { id: "legacy" }]]),
        ),
      ),
      danger("Empty trash", () => commit([[T, null]])),
      danger("Delete all personal data in this browser", async () => {
        if (
          (await all("shareKeys")).length &&
          !confirm(
            "Delete private management keys too? Published links stay online and you may lose control.",
          )
        )
          return;
        if (
          (await all("contributionKeys")).length &&
          !confirm(
            "Lose withdrawal receipts? Withdraw observations first if needed.",
          )
        )
          return;
        cancelContributions();
        window.stopLogging?.();
        abort?.abort();
        localStorage.removeItem("pb_last_playlist");
        await write(stores.map((s) => [s, null]));
        for (let k of [
          "pb_last_playlist",
          "pb-install-dismissed",
          "pb-expand-shown",
          "pb-sync",
        ])
          localStorage.removeItem(k);
        location.replace("/");
      }),
    ),
  );
}
async function prune() {
  if (prefs.days)
    await write([[H, { before: Date.now() - prefs.days * 86400000 }]]);
}
const cards = () =>
  Array.from(document.querySelectorAll(".track-card"), (c) => c.music).filter(
    Boolean,
  );
function decorate() {
  for (let c of document.querySelectorAll(".track-card:not([data-local])")) {
    const t = track({
      title: c.querySelector(".track-title").textContent,
      artist: c.querySelector(".track-artist")?.textContent || "",
      image: art(c.querySelector("img")?.src),
      ...c.info,
    });
    c.music = t;
    c.dataset.local = "true";
    c.append(heart(t));
  }
}
window.localCards = () => ready.then(safe(decorate)).catch(() => {});
window.privateSession = () => !canRecord(prefs);
window.canLog = () => canRecord(prefs);
window.recordListen = safe(async (h) => {
  if (!window.canLog()) return;
  const t = track(h.track),
    old = historyRows.find((x) => x.id !== h.id && key(x.track) === key(t));
  const entry = { ...h, track: t, replay: !!old };
  await write([[H, entry]], [[S, "prefs", prefs.rev]]);
  historyRows = [entry, ...historyRows.filter((x) => x.id !== entry.id)];
});
ready = (async () => {
  await openDB(
    safe(async (names) => {
      if (names.length === 1 && names[0] === R) return;
      await load();
      if (names.includes(P) && names.includes(H) && names.includes(S)) {
        location.reload();
        return;
      }
      if (prefs.private || prefs.noHistory) window.stopLogging?.();
      if (!root.hidden && names.some((n) => [P, T, L, "folders"].includes(n))) {
        if (page === "Liked Songs") liked();
        else if (page === "My Library") library();
        else notice("Library updated in another tab. Reopen to refresh.");
      }
    }),
  );
  await load();
  if (!prefs.initialized) {
    prefs = { ...prefs, id: "prefs", initialized: true, rev: uid() };
    await write([[S, prefs]]);
  }
  await prune();
  if ((await all(R)).some((v) => v.time < Date.now() - 604800000))
    await write([[R, { before: Date.now() - 604800000 }]]);
  await load();
  decorate();
})();
ready.catch(() =>
  notice("Library unavailable. Enable browser storage and reload.", true),
);
for (const [id, f] of [
  ["openLibrary", library],
  ["openDiscover", () => discover()],
  ["saveLocal", () => form(create("", cards()), true)],
])
  $(id).onclick = safe(async () => {
    await ready;
    await load();
    f();
  });
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !root.hidden) home();
});

if (location.hash === "#play-share")
  ready
    .then(
      safe(() => {
        const queue = JSON.parse(sessionStorage.getItem("pbSharedQueue"));
        sessionStorage.removeItem("pbSharedQueue");
        history.replaceState(null, "", "/");
        if (Array.isArray(queue) && queue.length <= 500)
          play(queue.map((title) => track({ title })));
      }),
    )
    .catch(() => {});

for (const id of ["shareBtn", "publishBtn"]) {
  $(id)?.addEventListener(
    "click",
    (e) => {
      if (window.firebaseDb) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      $("saveLocal").click();
      notice("Save locally first, then choose Share playlist.");
    },
    true,
  );
}
