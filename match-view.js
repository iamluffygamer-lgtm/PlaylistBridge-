import { openDB, get, all, write, uid } from "./storage.js";
import { periods as labels, validEvent } from "./dna.js";
import { profileFor, invalidateIdentity } from "./music-identity.js";
import { categories } from "./classification.js";
import { artwork, card, sizes, png } from "./aura.js";
import { saveFile, pack } from "./portable.js";
import { key, norm, unique, track } from "./music.js";
import {
  periods,
  validate,
  limit,
  parse,
  encode,
  decode,
  project,
  compare,
  signature,
  common,
  mix,
  ids,
} from "./match.js";

const $ = (s) => document.getElementById(s),
  people = $("people"),
  mine = $("mine"),
  results = $("results"),
  saved = $("saved");
const el = (tag, ...kids) => {
  const n = document.createElement(tag);
  n.append(...kids);
  return n;
};
const row = (...kids) => {
  const n = el("div", ...kids);
  n.className = "line";
  return n;
};
const msg = (s) => ($("notice").textContent = s);
const run = (f) => async () => {
  try {
    msg("");
    await f();
  } catch (e) {
    if (e.name !== "AbortError")
      msg(
        "Could not complete this action. Check the profile, version, storage or browser permissions.",
      );
  }
};
const button = (s, f) => {
  const b = el("button", s);
  b.onclick = run(f);
  return b;
};
const field = (s, type = "text") => {
  const n = el("input");
  n.type = type;
  n.placeholder = s;
  n.setAttribute("aria-label", s);
  n.maxLength = 96;
  return n;
};
const select = (s, opts) => {
  const n = el("select");
  n.setAttribute("aria-label", s);
  for (const v of opts)
    n.add(
      new Option(
        s === "Profile source"
          ? labels[v] || v
          : s === "Track count"
            ? v + " tracks"
            : v,
        v,
      ),
    );
  return n;
};
const label = (s, n) => el("label", n, " " + s);
const text = (s) => el("p", s),
  head = (s) => el("h2", s);
const name = (t) =>
  t.title +
  " — " +
  t.artist +
  (t.recordingVersion ? " (" + t.recordingVersion + ")" : "") +
  (t.isrc ? " · " + t.isrc : "");
const show = (k, x) => (k === "songs" ? name(x) : Array.isArray(x) ? x[0] : x);
function preview(p) {
  const box = el("div", text("Profile v1 · " + (labels[p.period] || p.period)));
  for (const k of ["artists", "songs", "languages", "genres", "categories"])
    if (p[k])
      box.append(
        text(
          k +
            " · " +
            p[k]
              .map(
                (x) =>
                  show(k, x) +
                  (Array.isArray(x) ? " " + Math.round(x[1] * 100) + "%" : ""),
              )
              .join(", "),
        ),
      );
  if (p.behavior)
    box.append(
      text(
        "Artist diversity / first observed / replay · " +
          p.behavior.map((n) => Math.round(n * 100) + "%").join(" / "),
      ),
    );
  if (p.palette) box.append(text("Aura hues · " + p.palette.join(", ")));
  box.append(
    el(
      "details",
      el("summary", "Exact profile data"),
      el("pre", JSON.stringify(p, null, 1)),
    ),
  );
  return box;
}
let guests = [],
  own = null,
  snapshot = "",
  local = [],
  events = [],
  prefs = {},
  archive = {},
  controller = new AbortController();
const profiles = () => (own ? [own, ...guests] : guests);
function add(p) {
  if (
    profiles().length >= 5 ||
    profiles().some((q) => signature(q) === signature(p))
  )
    return msg("Already included or group full. Remove a participant first.");
  guests.push(p);
  snapshot = "";
  render();
}
const source = select("Profile source", ["selected", "library", ...periods]);
const artists = field("Artists separated by commas"),
  category = select("Starter category", ["Choose category", ...categories]);
const flags = {};
const choices = row();
for (const [k, title] of Object.entries({
  languages: "Languages",
  genres: "Genres",
  categories: "Categories (may reflect playlist themes)",
  artists: "Artist names",
  songs: "Recordings with credits, versions and ISRC",
  behavior: "Diversity, discovery and replay ratios",
  palette: "Aura hues (may suggest listening time)",
})) {
  const n = (flags[k] = field(title, "checkbox"));
  n.checked = k === "languages" || k === "categories";
  choices.append(label(title, n));
}
const starter = row(artists, category);
function reset() {
  controller.abort();
  controller = new AbortController();
  own = null;
  snapshot = "";
  starter.hidden = source.value !== "selected";
  flags.songs.disabled = !flags.artists.checked;
  if (flags.songs.disabled) flags.songs.checked = false;
  render();
}
mine.append(
  head("Your profile"),
  text(
    "Choose a starter category or enter artists and enable names. Library uses saved tracks and likes. Listening periods use recorded activity. Only the preview below is included.",
  ),
  source,
  starter,
  choices,
  button("Preview my profile", async () => {
    reset();
    const signal = controller.signal,
      period = source.value;
    if (periods.includes(period) && prefs.private)
      return msg(
        "Private listening is on. Choose a starter or library profile.",
      );
    const stats = periods.includes(period)
      ? (await profileFor(period, null, signal)).current
      : null;
    signal.throwIfAborted();
    const tracks =
      period === "selected"
        ? artists.value
            .split(",")
            .map((artist) => ({ title: "", artist: artist.trim() }))
        : local;
    const options = Object.fromEntries(
      Object.entries(flags).map(([k, n]) => [k, n.checked]),
    );
    if (period === "selected") options.songs = false;
    let p;
    try {
      p = project(
        period,
        options,
        tracks,
        stats,
        period === "selected" ? [category.value] : [],
      );
    } catch {
      return msg(
        "No supported details selected. Try a starter category, artist names or another period.",
      );
    }
    if (guests.length >= 5) return msg("Remove a participant first.");
    own = p;
    render();
  }),
  el("div"),
);
source.addEventListener("input", () => {
  flags.categories.checked = source.value === "selected";
});
mine.oninput = reset;
const review = mine.lastChild;
function render() {
  results.replaceChildren();
  review.replaceChildren();
  const file = field("Import .pbmatch", "file");
  file.accept = ".pbmatch";
  file.onchange = run(async () => {
    const signal = controller.signal;
    const f = file.files[0];
    file.value = "";
    if (
      !f ||
      f.size > limit ||
      !/^.+\.pbmatch$/i.test(f.name) ||
      /[<>\p{C}]/u.test(f.name)
    )
      return msg("Choose a .pbmatch file up to 32 KiB.");
    try {
      const p = parse(new Uint8Array(await f.arrayBuffer()));
      if (!signal.aborted) add(p);
    } catch (e) {
      msg(
        e.message.startsWith("Unsupported Match")
          ? e.message
          : "Invalid Match Profile. Try a fresh export.",
      );
    }
  });
  people.replaceChildren(
    head("Received profiles"),
    label("Import .pbmatch", file),
  );
  guests.forEach((p, i) =>
    people.append(
      row(
        "P" + (i + (own ? 2 : 1)) + " · " + (labels[p.period] || p.period),
        button("Remove P" + (i + (own ? 2 : 1)), () => {
          guests.splice(i, 1);
          snapshot = "";
          render();
        }),
      ),
      preview(p),
    ),
  );
  if (own) {
    if (guests.some((p) => signature(p) === signature(own)))
      review.append(
        text(
          "Your selection is identical to a received profile. Check for copies before comparing.",
        ),
      );
    const url = location.origin + "/match.html" + encode(own);
    review.append(
      el("h3", "P1 · Your disclosure"),
      preview(own),
      text(
        "Links and files are readable by anyone holding them. Encoding is not encryption. Nothing is returned automatically. Shared copies cannot be revoked.",
      ),
      row(
        button("Remove my profile", reset),
        button("Export .pbmatch", () =>
          saveFile(JSON.stringify(own), "taste.pbmatch"),
        ),
        url.length <= 1800
          ? button(
              guests.length ? "Copy reciprocal invitation" : "Copy invitation",
              async () => {
                await navigator.clipboard.writeText(url);
                msg(
                  "Copied your profile link. Share only with people you trust.",
                );
              },
            )
          : text("Too large for a link. Use the file."),
      ),
    );
  }
  if (guests.length === 1 && !own)
    people.append(
      button("Explore disclosed music", () => {
        results.replaceChildren();
        studio(guests);
        results.scrollIntoView();
      }),
    );
  if (profiles().length >= 2)
    review.append(button("Compare locally", () => dashboard(profiles())));
}
const store = "match-v1";
async function persist(entries) {
  const next = { id: store, rev: uid(), entries: entries.slice(0, 10) };
  await write([["settings", next]], [["settings", store, archive.rev]]);
  archive = next;
  historyView();
}
function historyView() {
  saved.replaceChildren(
    head("Match history"),
    text(
      "Saving retains all compared profiles here on this device. Up to ten snapshots. Deleting a snapshot removes its stored profiles. Downloads, saved playlists and shared images remain separate.",
    ),
  );
  const entries = archive.entries;
  entries.forEach((e, i) =>
    saved.append(
      row(
        e.label + " · " + new Date(e.time).toLocaleDateString(),
        button("Open snapshot", () => {
          own = e.mine ? e.ps[0] : null;
          guests = e.ps.slice(e.mine ? 1 : 0);
          snapshot = "Saved snapshot · " + e.label;
          render();
          dashboard(profiles());
        }),
        button("Delete snapshot", async () => {
          await persist(entries.filter((x) => x !== e));
          clearSession();
        }),
      ),
    ),
  );
  saved.append(
    button("Clear all matches", async () => {
      await persist([]);
      clearSession();
    }),
  );
}
function clearSession() {
  guests = [];
  reset();
}
function dashboard(ps) {
  const pairs = [],
    matrix = ps.map(() => []),
    table = el(
      "table",
      el("caption", "Disclosed overlap · — means exploratory"),
    );
  const names = ps.map((_, i) => "P" + (i + 1));
  table.append(el("tr", el("th", ""), ...names.map((n) => el("th", n))));
  ps.forEach((p, i) =>
    table.append(
      el(
        "tr",
        el("th", names[i]),
        ...ps.map((q, j) => {
          if (i === j) return el("td", "·");
          const r = matrix[j][i] ?? compare(p, q);
          matrix[i][j] = r;
          if (i < j) pairs.push({ ...r, title: names[i] + " + " + names[j] });
          return el("td", r.score === null ? "—" : r.score + "%");
        }),
      ),
    ),
  );
  const note = field("Local label");
  results.replaceChildren(
    head(snapshot || "New comparison"),
    text(
      "Overlap only within these disclosures. Exact credits and versions are provisional. This says nothing about relationships. Change your source and preview again to recalculate.",
    ),
    table,
  );
  for (const r of pairs)
    results.append(
      el(
        "h3",
        r.title +
          " · " +
          (r.score === null
            ? "Exploratory · insufficient comparable evidence"
            : r.score + "% overlap"),
      ),
      text(
        r.coverage +
          "% weighted coverage · " +
          (r.score === null
            ? "Low confidence. Need matching periods, three credits or recordings each and half the signal weight."
            : "Limited confidence. Self-reported selections with comparable period labels."),
      ),
      text(
        r.parts.map(([k, v, w]) => k + " " + v + "% × " + w).join(" · ") ||
          "No common dimensions",
      ),
    );
  results.append(
    text(
      "Songs and artists use intersection over union. Genres, languages and categories use shared distribution mass. Behavior uses average ratio similarity. Missing fields are skipped.",
    ),
  );
  const shared = [],
    overlap = {};
  for (const k of ["artists", "songs", "genres", "languages", "categories"]) {
    const a = common(ps, k);
    overlap[k] = new Set(a.map((x) => norm(show(k, x))));
    if (a.length) {
      results.append(
        text("Shared " + k + " · " + a.map((x) => show(k, x)).join(", ")),
      );
      if (k !== "songs" && k !== "artists") shared.push(k);
    }
  }
  ps.forEach((p, i) => {
    const diff = ["artists", "genres", "languages", "categories"].flatMap((k) =>
      (p[k] || [])
        .filter((x) => !overlap[k].has(norm(show(k, x))))
        .map((x) => show(k, x)),
    );
    results.append(
      text(
        names[i] +
          " · " +
          (labels[p.period] || p.period) +
          " · " +
          (p.songs?.length || 0) +
          " recordings · Outside common ground: " +
          (diff.join(", ") || "none disclosed"),
      ),
    );
  });
  results.append(
    row(
      note,
      button("Save comparison and profiles", async () => {
        await persist([
          {
            label: note.value.trim() || "Match",
            time: Date.now(),
            mine: !!own,
            ps,
          },
          ...archive.entries,
        ]);
        msg("Snapshot saved locally");
      }),
    ),
  );
  cards(ps, pairs, shared);
  studio(ps);
  results.tabIndex = -1;
  results.focus({ preventScroll: true });
  results.scrollIntoView();
}
function cards(ps, pairs, shared) {
  const palettes = ps.filter((p) => p.palette).map((p) => p.palette);
  const visual = (h) => ({
    colors: h.map((x) => "hsl(" + x + " 83% 65%)"),
    loops: 5,
    seed: h.reduce((a, b) => 31 * a + b, 0),
    name: "Music Aura",
    reason: "Creative palette only",
  });
  const combined =
    palettes.length > 1
      ? visual(
          palettes
            .flat()
            .sort((a, b) => a - b)
            .filter((_, i) => i % palettes.length === 0),
        )
      : null;
  if (palettes.length)
    results.append(
      head("Aura Match"),
      text("Creative colors only. The palette has no score weight."),
      row(
        ...ps.map((p, i) =>
          p.palette
            ? el(
                "figure",
                artwork(visual(p.palette)),
                el("figcaption", "P" + (i + 1)),
              )
            : "",
        ),
        combined
          ? el("figure", artwork(combined), el("figcaption", "Combined"))
          : "",
      ),
    );
  const type = select("Card type", [
      "Music Match",
      "Friendship Music",
      "Duo Mix",
      "Group Match",
      ...(combined ? ["Combined Aura"] : []),
    ]),
    size = select("Card size", Object.keys(sizes)),
    score = field("Overlap", "checkbox"),
    details = field("Shared dimensions", "checkbox"),
    art = field("Combined artwork", "checkbox");
  const canvas = el("canvas");
  canvas.role = "img";
  function paint() {
    const period = score.checked
      ? pairs.length === 1
        ? pairs[0].score === null
          ? "Exploratory"
          : pairs[0].score + "% disclosed overlap"
        : ps.length + " profiles"
      : "";
    const stats =
      details.checked && shared.length ? ["Shared " + shared.join(" · ")] : [];
    const frame = card({
      size: size.value,
      type: type.value,
      period,
      stats,
      aura: art.checked ? combined : null,
    });
    canvas.width = frame.width;
    canvas.height = frame.height;
    canvas.getContext("2d").drawImage(frame, 0, 0);
    canvas.setAttribute("aria-label", [type.value, period, ...stats].join(" "));
  }
  const controls = row(
    type,
    size,
    label("Overlap", score),
    label("Shared dimensions", details),
    combined ? label("Combined artwork", art) : "",
  );
  controls.onchange = () => {
    if (type.value === "Combined Aura") art.checked = true;
    paint();
  };
  paint();
  results.append(
    head("Share a card"),
    text("Only visible pixels are shared. No profile, credits or track list."),
    controls,
    canvas,
    row(
      button("Download PNG", async () => {
        const a = el("a");
        a.href = URL.createObjectURL(await png(canvas));
        a.download = "match.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      }),
      navigator.share
        ? button("Share PNG", async () => {
            const files = [await png(canvas)];
            if (navigator.canShare?.({ files }))
              await navigator.share({ files });
            else msg("Use Download PNG on this browser.");
          })
        : "",
    ),
  );
}
function play(ts) {
  sessionStorage.setItem(
    "pbSharedQueue",
    JSON.stringify(
      ts.map((t) =>
        [
          t.artist,
          t.title,
          t.recordingVersion &&
          !norm(t.title).includes(norm(t.recordingVersion))
            ? t.recordingVersion
            : "",
        ]
          .filter(Boolean)
          .join(" "),
      ),
    ),
  );
  const tab = window.open("/#play-share", "_blank");
  sessionStorage.removeItem("pbSharedQueue");
  if (tab) tab.opener = null;
  else msg("Allow a new tab for playback.");
}
function studio(ps) {
  const mode = select("Mix mode", [
      "Common Ground",
      "Shared recordings",
      "Balanced",
      "Discovery",
      "Taste Swap",
    ]),
    size = select("Track count", ["6", "12", "20", "30"]),
    language = field("Language code or label"),
    mood = select("Mood", ["Any mood", ...categories]),
    avoid = field("Exclude artists or titles, comma separated"),
    intensity = select("Discovery intensity", [
      "Familiar first",
      "Explore more",
    ]);
  const excluded = ps.map((_, i) => field("Exclude P" + (i + 1), "checkbox"));
  let tracks = [],
    locks = [],
    blocked = [],
    offset = 0;
  const output = el("div"),
    library = new Set(local.map(key)),
    heard = new Set(events.map((h) => key(h.track))),
    known = new Set(
      [...local, ...events.map((h) => h.track)].map((t) =>
        norm(t.artist || ""),
      ),
    );
  const unfamiliar = [
    ...new Set(
      guests.flatMap((p) => p.artists || []).filter((s) => !known.has(norm(s))),
    ),
  ];
  const artistFilter = select("Explore artist", [
    "Any artist",
    ...new Set(ps.flatMap((p) => p.artists || [])),
  ]);
  const controls = row(
    mode,
    artistFilter,
    size,
    language,
    mood,
    avoid,
    intensity,
    ...excluded.map((n, i) => label("Exclude P" + (i + 1), n)),
  );
  function generate() {
    const active = ps.filter(
      (p, i) =>
        !excluded[i].checked && (mode.value !== "Taste Swap" || p !== own),
    );
    tracks = active.length
      ? mix(active, local, prefs, {
          artist: artistFilter.selectedIndex ? artistFilter.value : "",
          mode: mode.value,
          size: +size.value,
          language: language.value.trim(),
          category: mood.selectedIndex ? mood.value : "",
          intensity: intensity.selectedIndex * 2,
          avoid: avoid.value
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
          locks,
          blocked,
          offset,
        })
      : [];

    locks = locks.filter((t) => tracks.some((x) => key(x) === key(t)));
    draw();
  }
  const playlist = (ts) => ({
    id: uid(),
    rev: uid(),
    time: Date.now(),
    created: Date.now(),
    folderId: null,
    cover: "Auto",
    title: mode.value + " Mix",
    description: "",
    tracks: ts.map(track),
  });
  function remember(ts) {
    local = unique([...local, ...ts]);
    for (const t of ts) library.add(key(t));
    invalidateIdentity();
    draw();
  }
  async function save(ts) {
    await write([["playlists", playlist(ts)]]);
    remember(ts);
    msg("Saved locally. Open My Library to edit or Share playlist.");
  }
  function draw() {
    output.replaceChildren(
      text(
        tracks.length +
          " of " +
          size.value +
          " tracks · Limited by available credits, filters and exclusions. Playback and reported recordings are unverified.",
      ),
    );
    for (const t of tracks) {
      const k = key(t),
        locked = locks.some((x) => key(x) === k);
      output.append(
        row(
          name(t),
          text(
            (library.has(k) ? "In library" : "Absent from library") +
              " · " +
              (heard.has(k)
                ? "In retained activity"
                : events.length
                  ? "No match in retained activity"
                  : "Listening status unknown"),
          ),
          button("Play", () => play([t])),
          button("Like", async () => {
            await write([["likedTracks", { ...track(t), id: k }]]);
            remember([t]);
            msg("Liked locally");
          }),
          button("Save song", () => save([t])),
          button(locked ? "Unlock" : "Lock", () => {
            locks = locked ? locks.filter((x) => key(x) !== k) : [...locks, t];
            draw();
          }),
        ),
      );
      if (!locked)
        output.lastChild.append(
          button("Replace", () => {
            blocked.push(k);
            generate();
          }),
          button("Dismiss", async () => {
            const next = {
              ...prefs,
              id: "prefs",
              rev: uid(),
              disliked: [...new Set([...(prefs.disliked || []), k])],
            };
            await write(
              [["settings", next]],
              [["settings", "prefs", prefs.rev]],
            );
            prefs = next;
            generate();
          }),
        );
    }
    if (tracks.length)
      output.append(
        row(
          button("Play mix", () => play(tracks)),
          button("Shuffle", () => {
            for (let i = tracks.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [tracks[i], tracks[j]] = [tracks[j], tracks[i]];
            }
            draw();
          }),
          button("Save mix", () => save(tracks)),
          button("Use in Sessions", () => {
            sessionStorage.setItem(
              "pbSessionSeed",
              JSON.stringify(
                tracks.map(({ title, artist, recordingVersion, isrc }) => ({
                  title,
                  artist,
                  recordingVersion,
                  isrc,
                })),
              ),
            );
            location.assign("/sessions.html");
          }),
          button("Export mix", () =>
            saveFile(
              pack([playlist(tracks)], [], [], {}, true),
              "mix.pbplaylist",
            ),
          ),
        ),
      );
  }
  controls.oninput = () => {
    locks = [];
    blocked = [];
    offset = 0;
    output.replaceChildren();
  };
  results.append(
    head("Common Ground & Taste Swap"),
    text(
      "Choose Shared recordings for exact overlap or Common Ground for related picks. Balanced rotates contributors. Discovery favors tracks outside your library. Taste Swap uses received recordings only.",
    ),
    text(
      "Artists outside this library and retained activity · " +
        (unfamiliar.join(", ") || "none disclosed"),
    ),
    text(
      "Play opens the provider player in a new tab. Likes, dismissals and saves update your library. Locks protect selections on regeneration. Changing filters resets locks. Mood requires editorial tags.",
    ),
    controls,
    row(
      button("Generate mix", generate),
      button("Regenerate", () => {
        offset++;
        generate();
      }),
    ),
    output,
  );
}
let revision = 0;
async function refresh() {
  invalidateIdentity();
  const version = ++revision;
  const [lists, likes, h, p, a] = await Promise.all([
    all("playlists"),
    all("likedTracks"),
    all("listeningHistory"),
    get("settings", "prefs"),
    get("settings", store),
  ]);
  if (version !== revision) return;
  prefs = p || {};
  events = prefs.private || prefs.off ? [] : h.filter(validEvent);
  local = unique([...likes, ...lists.flatMap((l) => l.tracks)]);
  archive = { rev: a?.rev, entries: [] };
  if (Array.isArray(a?.entries))
    for (const e of a.entries.slice(0, 10)) {
      try {
        if (
          typeof e.label === "string" &&
          e.label.length <= 96 &&
          Number.isSafeInteger(e.time) &&
          Array.isArray(e.ps) &&
          e.ps.length >= 2 &&
          e.ps.length <= 5 &&
          e.ps.every(validate)
        )
          archive.entries.push(e);
      } catch {}
    }
  historyView();
}
addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
function receive(h) {
  if (!h) return;
  try {
    add(decode(h));
  } catch {
    msg(
      "Invalid, oversized or unsupported invitation. Ask for a new link or file.",
    );
  }
}
addEventListener("hashchange", () => {
  const h = location.hash;
  history.replaceState(null, "", "/match.html");
  receive(h);
});
let fragment = location.hash;
history.replaceState(null, "", "/match.html");
await run(async () => {
  await openDB(runChange);
  await refresh();
  reset();
  receive(fragment);
  fragment = "";
})();
async function runChange(names) {
  if (
    !names.some((n) =>
      ["settings", "listeningHistory", "playlists", "likedTracks"].includes(n),
    )
  )
    return;
  const hadSnapshot = !!snapshot;
  controller.abort();
  controller = new AbortController();
  if (own && (periods.includes(own.period) || own.period === "library"))
    own = null;
  if (
    hadSnapshot ||
    (names.includes("settings") && names.includes("listeningHistory"))
  )
    clearSession();
  else render();
  await refresh();
  msg("Local data changed in another tab. Review your profiles again.");
}
