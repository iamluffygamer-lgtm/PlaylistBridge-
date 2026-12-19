import { dashboard, invalidateIdentity } from "./music-identity.js";
import { validEvent } from "./dna.js";
function musicIdentity() {
  return dashboard({
    view,
    btn,
    txt,
    heading,
    node,
    row,
    select,
    label,
    field,
    play,
    archive,
    recent,
    discover,
    studio: moodStudio,
    privacy,
    erase: clearHistory,
    save: (title, ts) => form(create(title, ts), true, { localOnly: true }),
    rediscover: () => selection(back),
    state: () => ({ signal: abort.signal, lists, likes, historyRows, prefs }),
  });
}
import { studio, pruneStudio } from "./studio.js";
function moodStudio(initial = []) {
  return studio(
    {
      view,
      node,
      row,
      txt,
      heading,
      field,
      select,
      btn,
      label,
      songRow,
      play,
      shuffle,
      create,
      form: (playlist, add) => form(playlist, add, { localOnly: true }),
      exportMenu,
      archive,
      state: () => ({ prefs, lists, likes, historyRows, signal: abort.signal }),
    },
    initial,
  );
}
import {
  calendar,
  DAY,
  taste,
  seeds,
  choose,
  clusters,
  allowed,
  continuation,
} from "./discovery.js";
const daily = "Discover Daily",
  weekly = "Discover Weekly",
  single = "Song of the Day",
  mixes = "Daily Mixes",
  quick = "Quick discovery",
  artistsView = "New artists",
  back = "Rediscover";
const archiveId = "discovery-v1";
import { classify, taxonomy } from "./classification.js";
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
  if (prefs.private || !prefs.continueRadio) Player.stopRadio();
  const slot = $("dailySlot");
  if (slot) {
    slot.replaceChildren();
    slot.hidden = true;
    if (
      !prefs.private &&
      !prefs.off &&
      (likes.length || historyRows.length || lists.some((l) => l.tracks.length))
    ) {
      slot.hidden = false;
      for (const name of [daily, single, back])
        slot.append(btn(name, () => selection(name), "example-chip"));
    }
  }
  historyRows = historyRows.filter(validEvent);
  historyRows.sort((a, b) => b.time - a.time);
  syncLikes();
}
async function commit(ops, guards = [], msg = "Saved on this device") {
  notice("Saving…");
  reconcile(ops, guards, folders, lists);
  await write(ops, guards);
  invalidateIdentity();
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
      ["Music Identity", musicIdentity],
      ["Sessions", () => location.assign("/sessions.html")],
      ["Music Match", () => location.assign("/match.html")],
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
async function save(p, ops = [], { localOnly = false } = {}) {
  await commit([...ops, [P, version(p)]], [[P, p.id, p.rev]]);
  if (!localOnly) edited(find(p.id));
  edit(find(p.id));
}
function form(p = create(""), add = false, optionsForSave = {}) {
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
    !p.rev && !p.tracks.length && btn("Mood Studio", () => moodStudio()),
    add && target,
    options,
    details,
    row(
      btn(
        "Save",
        async () => {
          let old = find(target.value);
          if (old) return append(old, p.tracks, optionsForSave);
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
            optionsForSave,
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
async function append(p, ts, optionsForSave = {}) {
  if (!p) throw Error("Choose a playlist first");
  await save(
    { ...p, tracks: p.tracks.concat(fresh(review(p.tracks, ts))) },
    [],
    optionsForSave,
  );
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
    row(
      btn("+ Create", () => form(), "primary"),
      btn("Mood Studio", () => moodStudio()),
      btn("Folders", openFolders),
      btn("Import", importer),
      btn("Backup", () => backup(selected.size ? chosen() : lists)),
      btn("Trash", trash),
      btn("My Shares", mine),
    ),
  );
  if (
    prefs.remind &&
    Date.now() - (prefs.backup || 0) > prefs.remind * 86400000
  )
    body.append(txt("Backup due. Save a copy outside this browser."));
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
    row(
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
function play(ts, playlistId = null, start = 0, station = null) {
  if (!ts.length) throw Error("No songs to play");
  Player.init(
    ts.map((t, i) => ({
      ...t,
      query: t.artist + " " + t.title,
      playlistId,
      start: i ? 0 : start,
    })),
    station,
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
      const adding = !isLiked(t);
      await commit([[L, !adding ? key(t) : { ...track(t), id: key(t) }]]);
      if (
        adding &&
        [
          daily,
          weekly,
          single,
          mixes,
          artistsView,
          quick,
          back,
          "Discovery history",
        ].includes(page) &&
        !root.hidden
      )
        await record("like " + page, { name: "Liked discovery", tracks: [t] });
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
    row(heart(t), ...controls, links),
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
        c,
        btn("Radio", () => discover([t], null, "Song Radio")),
      );
      if (!isLikes) {
        r.append(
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
          btn("Use in Mood Studio", () => moodStudio(ts)),
        ),
      ),
    ),
  );
  if (!isLikes) {
    const size = select("Extend by", ["5", "10", "25", "50"]),
      dups = ts.length - unique(ts).length;
    body.append(
      row(
        btn("+ Search", () => lookup("", (x) => append(p, [x]))),
        btn("Edit details", () => form(p)),
        btn("Share playlist", () => publish("playlist", [p])),
        btn("Contribute", () => intel.preview(p)),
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
        btn("Delete", () => remove([p])),
        undo.length ? btn("Undo", () => update(undo.at(-1), "undo")) : null,
        redo.length ? btn("Redo", () => update(redo.at(-1), "redo")) : null,
        dups
          ? btn(
              "Remove " + dups + " duplicates",
              () => confirm("Keep only first copies?") && update(unique(ts)),
            )
          : null,
      ),
      row(
        size,
        btn("Smart Extend", () => discover(ts, p, "Smart Extend", +size.value)),
        btn("Smart Shuffle", () =>
          discover(ts, p, "Smart Shuffle", +size.value),
        ),
      ),
    );
  }
  body.append(
    exportMenu(p),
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
    ),
    rows,
  );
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
    discoveryNav(),
    txt(
      context ||
        "Your preferences stay here. Individual artist or genre searches go to Apple via Netlify.",
    ),
    row(
      btn("For You", () => discover()),
      btn("Community discovery", intel.discover),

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
        if (pool.length && !prefs.off) {
          const graphRows = pool.slice();
          body.append(
            btn("Explore new artist credits from these connections", () =>
              selection(artistsView, false, graphRows),
            ),
          );
        }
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
    "",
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
      btn("▶ Play radio", () => radio(ts), "primary"),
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
        !prefs.private &&
          btn("Not interested", async () => {
            await settings({ disliked: [...(prefs.disliked || []), key(t)] });
            again();
          }),
        !prefs.private &&
          btn("Hide artist", async () => {
            await settings({
              hidden: [...(prefs.hidden || []), norm(t.artist)],
            });
            again();
          }),
      ),
    );
    body.append(item);
  }
}
async function recent() {
  historyRows = (await all(H))
    .filter(validEvent)
    .sort((a, b) => b.time - a.time);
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
    await settings({}, [[H, null]]);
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
      const saved = await get(S, archiveId);
      if (
        saved?.entries.some(
          (e) => e.time < Date.now() - (prefs.retention || 30) * DAY,
        )
      ) {
        const cleaned = await archive();
        await write(
          [[S, { ...cleaned, rev: uid() }]],
          [[S, archiveId, cleaned.rev]],
        ).catch(() => {});
      }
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
          {
            artists: [],
            genres: [],
            hidden: [],
            disliked: [],
            accepted: [],
            languages: [],
          },
          [
            [R, null],
            [S, "discovery-v1"],
          ],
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
  if (prefs.days) {
    await write([[H, { before: Date.now() - prefs.days * 86400000 }]]);
    invalidateIdentity();
  }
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
  if (!window.canLog() || h.private) return;
  const t = track(h.track),
    old = historyRows.find((x) => x.id !== h.id && key(x.track) === key(t));
  const entry = { ...h, track: t, replay: !!old };
  await write([[H, entry]], [[S, "prefs", prefs.rev]]);
  historyRows = [entry, ...historyRows.filter((x) => x.id !== entry.id)];
  invalidateIdentity(true);
});
ready = (async () => {
  await openDB(
    safe(async (names) => {
      if (names.length === 1 && names[0] === R) return;
      invalidateIdentity();
      const hadHistory = historyRows.length;
      await load();
      if (names.includes(H) && hadHistory && !historyRows.length)
        window.stopLogging?.();
      if (names.includes(S) && !root.hidden) {
        root.dispatchEvent(new Event("filter-discovery"));
        if (
          [daily, weekly, single, mixes, artistsView, quick, back].includes(
            page,
          ) &&
          !root.querySelector("article")
        )
          notice("Settings or discoveries changed. Reopen to refresh.");
      }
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
  await pruneStudio().catch(() => {});
  const saved = await get(S, archiveId);
  if (
    saved?.entries.some(
      (e) => e.time < Date.now() - (prefs.retention || 30) * DAY,
    )
  ) {
    const cleaned = await archive();
    await write(
      [[S, { ...cleaned, rev: uid() }]],
      [[S, archiveId, cleaned.rev]],
    ).catch(() => {});
  }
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

if (location.hash === "#session-player")
  ready.then(async () => {
    const { mountPlayer } = await import("./session-player.js");
    mountPlayer(Player, track);
  });
if (location.hash === "#identity") ready.then(musicIdentity);
if (location.hash === "#library") ready.then(library);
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
      if (id === "shareBtn" && window.firebaseDb) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      $("saveLocal").click();
      notice("Save locally first, then choose Share playlist.");
    },
    true,
  );
}

// Discovery snapshots are independent of the provider cache and portable backups.
const recording = () => canRecord(prefs);
async function archive() {
  const store = (await get(S, archiveId)) || {
    id: archiveId,
    entries: [],
    counts: {},
  };
  store.entries = store.entries.filter(
    (e) => e.time > Date.now() - (prefs.retention || 30) * DAY,
  );
  return store;
}
async function record(event, entry, store, revision = prefs.rev) {
  if (!recording()) return;
  store ??= await archive();
  if (entry) store.entries.unshift({ ...entry, time: Date.now() });
  // A burst of feedback must not evict the current daily or weekly selection.
  const periods = new Set();
  store.entries = store.entries
    .filter((e, index) => {
      const first = e.period && !periods.has(e.period);
      periods.add(e.period);
      return index < 120 || first;
    })
    .slice(0, 150);
  store.counts[event] = (store.counts[event] || 0) + 1;
  await write(
    [[S, { ...store, rev: uid() }]],
    [
      [S, archiveId, store.rev],
      [S, "prefs", revision],
    ],
  );
}
function radio(ts) {
  play(
    ts,
    null,
    0,
    prefs.continueRadio && !prefs.private
      ? continuation(
          ts,
          () => prefs,
          search,
          (tracks) =>
            record("continuation", {
              name: "Radio continuation",
              tracks,
            }).catch(() => {}),
        )
      : null,
  );
  if (recording())
    return record("radio", { name: "Radio", tracks: ts.slice(0, 40) });
}
function discoveryNav() {
  const more = node(
    "details",
    "",
    node("summary", "", "Radio & Hidden Gems"),
    txt(
      "Choose a song or playlist for community options. Hidden Gems requires available PlaylistBridge observations. Popularity refers only to those observations.",
    ),
  );
  if (!prefs.off) {
    if (likes.length)
      more.append(
        btn("Liked songs radio", () => discover(likes, null, "Playlist Radio")),
      );
    const moods = new Map();
    for (const list of lists)
      for (const { category } of classify(list.title).labels) {
        if (
          !taxonomy.some((t) => t.dimension === "mood" && t.name === category)
        )
          continue;
        moods.set(
          category,
          unique([...(moods.get(category) || []), ...list.tracks]).filter((t) =>
            allowed(t, prefs),
          ),
        );
      }
    for (const [mood, songs] of moods)
      if (songs.length)
        more.append(
          btn(mood + " radio · based on playlist titles", () =>
            discover(songs, null, "Playlist Radio"),
          ),
        );
    const seed = [...likes, ...lists.flatMap((l) => l.tracks)].find((t) =>
      allowed(t, prefs),
    );
    if (seed)
      more.append(
        btn("Community options for " + seed.title, () =>
          discover([seed], null, "Song Radio"),
        ),
      );
  }
  return node(
    "div",
    "stack",
    row(
      btn("Mood Studio", () => moodStudio(), "primary"),
      ...[daily, weekly, single, mixes, back, artistsView, quick].map((s) =>
        btn(s, () => selection(s)),
      ),
      btn("Discovery history", () => past()),
      btn("Discovery settings", preferences),
    ),
    more,
  );
}
async function selection(name, refresh = false, connections = null) {
  const body = view(name, discoveryNav()),
    signal = abort.signal,
    p = prefs,
    now = Date.now(),
    week = name === weekly,
    dateKey = calendar(now, week);
  const store = await archive();
  if (signal.aborted) return;
  const entries = store.entries;
  const ctx = taste(lists, likes, historyRows, p, week);
  if (!p.off && name === back)
    ctx.local = unique([
      ...ctx.local,
      ...entries.filter((e) => e.name === "Accepted").flatMap((e) => e.tracks),
    ]);
  const id = JSON.stringify([name, dateKey, !!p.off]);
  const snapshot = entries.find((e) => e.period === id);
  const cached = snapshot?.tracks.some((t) => allowed(t, p)) ? snapshot : null;
  const show = (entry) => {
    if (signal.aborted) return;
    body.append(
      row(
        btn(name === single ? "Replace song" : "Refresh selection", () =>
          selection(name, true),
        ),
        btn("Previous selections", () => past(name)),
      ),
    );
    if (!entry.personal && name !== back)
      body.append(
        txt(
          "General discovery · Set favourite artists or genres in Discover to personalize.",
        ),
      );
    if (!navigator.onLine)
      body.append(
        txt("Offline · Playback and new searches need a connection."),
      );
    if (!recording())
      body.append(txt("History paused. New selections won’t be stored."));
    const visible = entry.tracks.filter((t) => allowed(t, prefs));
    if (!visible.length) {
      body.append(
        txt("No eligible tracks. Try refreshing or changing your preferences."),
      );
      return;
    }
    if (name === mixes) {
      const parts = clusters(visible);
      if (!parts.length)
        body.append(
          txt(
            "No groups of three matching songs yet. Try another search or save more music.",
          ),
        );
      for (const part of parts) body.append(collection(part));
    } else if (name === artistsView) {
      body.append(
        txt(
          "Provisional recording credits. Names may be shared by different artists.",
        ),
      );
      for (const t of visible.slice(0, 10))
        body.append(collection({ name: t.artist, tracks: [t] }, false, true));
    } else body.append(collection(entry, name === quick));
  };
  if (cached && !refresh && !connections && name !== quick) {
    show(cached);
    return record("open " + name, null, store, p.rev);
  }
  if (name === back) {
    if (p.off) {
      body.append(
        txt("Turn on personalization to revisit tracks from your library."),
      );
      return;
    }
    const recent = new Set(
      historyRows
        .filter((h) => h.time > now - (p.windowDays || 30) * DAY)
        .map((h) => key(h.track)),
    );
    body.append(
      txt(
        "From your library and history · No recorded play in the last " +
          (p.windowDays || 30) +
          " days. Listening records may be incomplete.",
      ),
    );
    return show({
      name,
      tracks: ctx.local.filter((t) => !recent.has(key(t))).slice(0, 40),
    });
  }
  const terms = connections ? [] : seeds(ctx, dateKey);
  const status = txt(
    "Searching Apple via Netlify for " + terms.join(" and ") + "…",
  );
  body.append(status);
  let pool = connections || [],
    failed = false;
  for (const term of terms) {
    if (!navigator.onLine) {
      failed = true;
      break;
    }
    try {
      pool.push(...(await search(term, signal, refresh, !p.private && !p.off)));
    } catch {
      failed = true;
    }
    if (signal.aborted) return;
    if (prefs.rev !== p.rev) {
      status.textContent =
        "Preferences changed. Reopen the selection to refresh.";
      return;
    }
  }
  status.textContent = failed
    ? "Search unavailable or incomplete. Showing available results. Refresh to retry."
    : connections
      ? "Based on the selected community connections."
      : "Apple search · " + terms.join(", ");
  if (failed && cached) {
    show(cached);
    return record("provider failure", null, store, p.rev);
  }
  const prior = entries.filter(
    (e) =>
      e.name === name && (name === artistsView || e.personal === ctx.personal),
  );
  if (name === quick)
    prior.unshift(
      ...entries
        .filter((e) => e.name === "Skipped" && calendar(e.time) === dateKey)
        .slice(0, 3),
    );
  const size =
    name === single
      ? 1
      : week
        ? p.weekSize || 35
        : name === daily
          ? p.daySize || 20
          : 60;
  if (name === artistsView) {
    const seen = new Set(
      [...ctx.local, ...prior.flatMap((e) => e.tracks)].map((t) =>
        norm(t.artist),
      ),
    );
    pool = pool.filter((t) => !seen.has(norm(t.artist)));
    ctx.local = [];
  }
  const result = choose(
    pool,
    ctx,
    p,
    [
      ...prior.slice(0, week ? 4 : 7),
      ...(!p.off
        ? entries
            .filter(
              (e) =>
                e.time > now - 7 * DAY &&
                ["Accepted", "Liked discovery", "Saved discovery"].includes(
                  e.name,
                ),
            )
            .slice(0, 10)
        : []),
    ],
    dateKey + (refresh ? now : ""),
    size,
  );
  const entry = {
    name,
    period: connections ? undefined : id,
    personal: ctx.personal || !!connections,
    ...result,
  };
  if (name === artistsView) {
    const names = new Set();
    entry.tracks = entry.tracks
      .filter((t) => !names.has(norm(t.artist)) && names.add(norm(t.artist)))
      .slice(0, 10);
    delete entry.reasons;
  }
  show(entry);
  await record(
    failed ? "provider failure" : "generate " + name,
    entry.tracks.length ? entry : null,
    store,
    p.rev,
  );
}
function collection(entry, one = false, artist = false) {
  const { name, tracks, reasons } = entry;
  let ts = tracks.filter((t) => allowed(t, prefs));
  const box = node("section", "stack", heading(name)),
    area = node("div", "stack");
  const target = select("Destination playlist", [
    ["", "Choose playlist"],
    ...lists.map((l) => [l.id, l.title]),
  ]);
  async function saveSongs(songs, newList) {
    if (!songs.length) return;
    if (newList) await save(create(name, songs));
    else await append(find(target.value), songs);
    await record(
      "playlist save " +
        ([daily, weekly, mixes, single].includes(name) ? name : "other"),
      { name: "Saved discovery", tracks: songs },
    );
  }
  const controls = row(
    btn("Play", () => play(ts)),
    btn("Shuffle", () => play(shuffle(ts))),
    btn("Start radio", () => radio(ts)),
    btn("Use in Mood Studio", () => moodStudio(ts)),
    btn("Save mix", () => saveSongs(ts, true)),
  );
  if (!one && !artist) box.append(controls);
  box.append(target, area);
  const draw = () => {
    area.replaceChildren();
    ts = ts.filter((t) => allowed(t, prefs));
    if (!ts.length) {
      area.append(txt("No more songs in this selection."));
      controls.hidden = true;
      return;
    }
    for (const t of one ? ts.slice(0, 1) : ts) {
      const next = () => {
        ts = ts.filter((x) => x !== t);
        draw();
      };
      const feedback = async (event, k, v) => {
        if (!prefs.private) {
          if (k)
            await settings({
              [k]: [...new Set([...(prefs[k] || []), v])].slice(-500),
            });
          await record(event, { name: event, tracks: [t] });
        }
        if (k === "hidden" || k === "disliked")
          root.dispatchEvent(new Event("filter-discovery"));
        if (one || k === "hidden" || k === "disliked") next();
        else notice("Preference saved");
      };
      const skip = btn("Skip", () => feedback("Skipped"));
      const song = songRow(
        t,
        async () => {
          play([t]);
          await record(
            "play " +
              ([daily, weekly, mixes, single].includes(name) ? name : "other"),
          );
        },
        btn("Save", () => saveSongs([t], true)),
        btn("Add to playlist", () => saveSongs([t], false)),
        btn("Similar Songs", () => discover([t], null, "Song Radio")),
        artist &&
          btn("Artist radio", () => discover([t], null, "Artist Radio")),
        artist &&
          !prefs.private &&
          btn("Favourite artist", () =>
            feedback("Favourite artist", "artists", t.artist),
          ),
        one && skip,
        !prefs.private &&
          btn("More Like This", () =>
            feedback("Accepted", "accepted", t.artist),
          ),
        !prefs.private &&
          btn("Not interested", () => feedback("Rejected", "disliked", key(t))),
        !prefs.private &&
          t.artist &&
          btn("Hide artist", () =>
            feedback("Hidden", "hidden", norm(t.artist)),
          ),
        btn("Share song", async () => {
          const text =
            t.title +
            " — " +
            t.artist +
            " " +
            getSearchLink(t.artist + " " + t.title, "youtube");
          if (navigator.share) await navigator.share({ text });
          else {
            await navigator.clipboard.writeText(text);
            notice("Song link copied");
          }
        }),
      );
      if (!one && !artist && name !== single) {
        const actions = song.lastElementChild;
        const extra = Array.from(actions.children).slice(2, -1);
        actions.insertBefore(
          node("details", "", node("summary", "", "More"), row(...extra)),
          actions.lastElementChild,
        );
      }
      const reason = reasons?.[tracks.indexOf(t)];
      if (reason) song.querySelector(".grow").append(txt(reason));
      if (one) {
        const like = song.querySelector(".heart");
        like.addEventListener("click", () => {
          if (!isLiked(t)) next();
        });
      }
      area.append(song);
    }
  };
  if (one) {
    box.tabIndex = 0;
    box.append(
      txt(
        "Focus here and press → to skip or L to toggle like. Skips only move ahead.",
      ),
    );
    box.onkeydown = (e) => {
      if (e.target !== box) return;
      if (e.key === "ArrowRight")
        area.querySelectorAll("button").forEach((b) => {
          if (b.textContent === "Skip") b.click();
        });
      if (e.key.toLowerCase() === "l") area.querySelector(".heart")?.click();
    };
  }
  root.addEventListener("filter-discovery", draw, { signal: abort.signal });
  draw();
  return box;
}
async function past(initial = "") {
  const q = field("Search discoveries", initial),
    dateInput = field("Filter by date", "", "date"),
    results = node("div", "stack");
  view(
    "Discovery history",
    discoveryNav(),
    row(
      q,
      dateInput,
      btn("Delete discovery history", async () => {
        if (confirm("Delete saved recommendations and local counters?")) {
          await write([[S, archiveId]]);
          past();
        }
      }),
    ),
    results,
  );
  const { entries } = await archive();
  const draw = () => {
    results.replaceChildren();
    for (const e of entries) {
      if (dateInput.value && calendar(e.time) !== dateInput.value) continue;
      if (
        !norm(
          [e.name, ...e.tracks.map((t) => t.title + " " + t.artist)].join(" "),
        ).includes(norm(q.value))
      )
        continue;
      const d = node(
        "details",
        "",
        node("summary", "", calendar(e.time) + " · " + e.name),
      );
      d.ontoggle = () => {
        if (d.open && d.children.length === 1) {
          if (e.name === mixes)
            for (const part of clusters(e.tracks)) d.append(collection(part));
          else d.append(collection(e));
        }
      };
      results.append(d);
    }
    if (!results.children.length)
      results.append(txt("No matching discoveries."));
  };
  q.oninput = dateInput.oninput = draw;
  draw();
}
function preferences() {
  const body = view(
    "Discovery settings",
    txt(
      "More Like This boosts the artist locally. Hiding affects all matching artist credits. Skips never block songs. Radio can send individual artist or genre terms to Apple via Netlify near the end of the queue.",
    ),
  );
  const patch = {};
  body.append(
    txt(
      "Choose how much familiar music to include. Sizes and taste changes apply on the next refresh.",
    ),
  );
  for (const [k, title, values, fallback] of [
    ["familiar", "Familiar songs per five", [0, 1, 2, 3, 4, 5], 2],
    ["daySize", "Daily songs", [10, 20, 30], 20],
    ["weekSize", "Weekly songs", [30, 35, 40], 35],
    ["windowDays", "Rediscover after days", [7, 30, 90], 30],
    ["retention", "Keep discoveries for days", [7, 30, 90], 30],
  ]) {
    const el = select(title, values.map(String), String(prefs[k] ?? fallback));
    el.onchange = () => (patch[k] = Number(el.value));
    body.append(row(label(title, el)));
  }
  const langs = field(
    "Preferred languages",
    (prefs.languages || []).join(", "),
  );
  body.append(label("Preferred languages, comma separated", langs));
  for (const [k, title] of [
    ["continueRadio", "Continue radio"],
    ["off", "Disable personalization"],
  ]) {
    const el = field(title, !!prefs[k], "checkbox");
    el.onchange = () => {
      patch[k] = el.checked;
      if (k === "continueRadio" && !el.checked) Player.stopRadio();
    };
    body.append(row(label(title, el)));
  }
  body.append(
    btn("Apply settings", async () => {
      await settings({
        ...patch,
        languages: langs.value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      await record("settings");
      preferences();
    }),
    btn("Reset recommendations", async () => {
      if (!confirm("Reset discovery preferences and delete discovery history?"))
        return;
      await settings(
        {
          artists: [],
          genres: [],
          accepted: [],
          languages: [],
          hidden: [],
          disliked: [],
          continueRadio: false,
          familiar: 2,
          daySize: 20,
          weekSize: 35,
          windowDays: 30,
          retention: 30,
        },
        [[S, archiveId]],
      );
      preferences();
    }),
  );
  for (const k of ["hidden", "disliked", "accepted", "artists"])
    for (const v of prefs[k] || [])
      body.append(
        btn("Remove " + k + " · " + v, async () => {
          await settings({ [k]: prefs[k].filter((x) => x !== v) });
          preferences();
        }),
      );
}
