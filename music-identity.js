import { periods, bounds } from "./dna.js";
import { calendar, allowed } from "./discovery.js";
import { artwork, card, png, sizes } from "./aura.js";
import { generate, refine } from "./mood.js";
import { interpret } from "./classification.js";
import { norm, key } from "./music.js";

const cache = new Map();
let revision = 0;
export function invalidateIdentity(playback = false) {
  revision++;
  cache.clear();
  window.dispatchEvent(
    new CustomEvent("music-identity-change", { detail: { playback } }),
  );
}
export function profileFor(kind, anchor, signal, now = Date.now()) {
  signal.throwIfAborted();
  const id = [
    revision,
    kind,
    bounds(kind, anchor ?? now).start,
    calendar(now),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  ].join("/");
  if (cache.has(id)) return Promise.resolve(cache.get(id));
  const version = revision;
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./dna-worker.js", import.meta.url), {
      type: "module",
    });
    const stop = () => {
      worker.terminate();
      signal.removeEventListener("abort", cancel);
    };
    const cancel = () => {
      stop();
      reject(new DOMException("Cancelled", "AbortError"));
    };
    signal.addEventListener("abort", cancel, { once: true });
    worker.onerror = () => {
      stop();
      reject(Error("Analysis unavailable"));
    };
    worker.onmessage = ({ data }) => {
      stop();
      if (signal.aborted || version !== revision) return cancel();
      if (!data) return reject(Error("Cannot read local history"));
      if (cache.size >= 6) cache.delete(cache.keys().next().value);
      cache.set(id, data);
      resolve(data);
    };
    worker.postMessage({ kind, anchor: anchor ?? now, now });
  });
}
const ratio = (n, d) => (d ? Math.round((n * 100) / d) + "%" : "unknown");
const duration = (seconds) =>
  Math.floor(seconds / 3600) +
  "h " +
  Math.floor((seconds / 60) % 60) +
  "m " +
  Math.floor(seconds % 60) +
  "s";
const dist = (items) =>
  items.map((x) => x.label + " × " + x.count).join(" · ") || "Unknown";
const date = (t) =>
  new Date(t).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const interval = (s, now) =>
  date(s.start) + " – " + date(Math.min(now, s.end - 1));
export function dashboard(ui) {
  const {
    view,
    btn,
    txt,
    heading,
    node,
    row,
    select,
    label,
    field,
    state,
    play,
    save,
    discover,
    studio,
    privacy,
    erase,
    recent,
    archive,
  } = ui;
  const body = view("Music Identity"),
    signal = state().signal;
  const period = select("Analysis period", Object.entries(periods), "30");
  const past = select("Rewind archive", []);
  const content = node("div", "stack");
  const status = txt("");
  status.setAttribute("role", "status");
  const group = (name, ...children) =>
    node("details", "studio-panel", node("summary", "", name), ...children);
  let controller, anchor, timer;
  const refresh = async () => {
    clearTimeout(timer);
    status.textContent = "";
    controller?.abort();
    controller = new AbortController();
    const job = AbortSignal.any([controller.signal, signal]);
    const now = Date.now(),
      kind = period.value,
      rewind = kind.endsWith("ly");
    past.hidden = !rewind;
    content.replaceChildren(txt("Reading listening history on this device…"));
    let data;
    try {
      data = await profileFor(kind, anchor, job, now);
    } catch (e) {
      if (!job.aborted && e.name !== "AbortError")
        content.replaceChildren(
          txt(
            "Could not read your history. Recalculate or reopen the library.",
          ),
        );
      return;
    }
    if (job.aborted) return;
    const s = data.current,
      b = data.before,
      st = state(),
      p = st.prefs;
    if (rewind) {
      const current = bounds(kind, now).start;
      past.replaceChildren(new Option("Current period", ""));
      for (const t of data.archive)
        if (t !== current) past.add(new Option("From " + date(t), String(t)));
      if (anchor != null && !data.archive.includes(anchor)) {
        anchor = undefined;
        return refresh();
      }
      past.value = anchor == null ? "" : String(anchor);
    }
    const title = kind === "all" ? periods.all : interval(s, now);
    content.replaceChildren(
      heading(kind === "all" ? title : periods[kind] + " · " + title),
      txt(
        (p.private || p.noHistory ? "Recording is paused. " : "") +
          (data.total
            ? "Retained playback · " +
              date(data.earliest) +
              " – " +
              date(data.latest) +
              " · " +
              data.total +
              " sessions. "
            : "No retained playback. ") +
          "Only recorded in-app activity, including restored history. Gaps are possible. Other platforms are outside this recap.",
      ),
      txt(
        "Current library · " +
          data.saved +
          " distinct saved recordings · " +
          data.liked +
          " liked. Saving or importing playlists adds no plays.",
      ),
    );
    if (data.ignored)
      content.append(
        txt(data.ignored + " invalid, private or future entries excluded."),
      );
    if (!s.n) {
      content.append(
        txt(
          "No recorded plays in this period. Try another period or play music with history enabled.",
        ),
      );
      return;
    }
    const tracks = s.tracks.map((x) => x.value).filter((t) => allowed(t, p));
    content.append(
      heading(
        s.n +
          (s.n === 1 ? " recorded play · " : " recorded plays · ") +
          duration(s.seconds),
      ),
      txt(
        "Measured playback · " +
          s.active +
          " active days · " +
          (s.n / s.active).toFixed(1) +
          " plays per active day · longest streak " +
          s.longest +
          " days",
      ),
      txt(
        s.completed +
          " confirmed endings among " +
          s.observed +
          " sessions with a final status · " +
          (s.n - s.observed) +
          " unknown · " +
          s.skips +
          " recorded skip flags.",
      ),
    );
    const leaders = group(
      "Top recordings and artists",
      heading("By recorded plays"),
      ...s.tracks.slice(0, 10).map((x) => txt(x.label + " × " + x.count)),
      heading("Artist credits"),
      txt(dist(s.artists)),
    );
    if (s.repeats)
      leaders.append(
        txt(
          "Most replayed · " +
            s.tracks[0].label +
            " · " +
            (s.tracks[0].count - 1) +
            " returns within the period",
        ),
      );
    leaders.open = true;
    content.append(leaders);
    if (tracks.length) {
      const actions = node("div", "stack");
      content.append(
        row(
          btn("Play top songs", () => play(tracks), "primary"),
          btn(rewind ? "Save Rewind playlist" : "Save top songs", () =>
            save(periods[kind], tracks),
          ),
        ),
      );
      const mix = async (outside) => {
        const entries = (await archive()).entries;
        if (job.aborted) return;
        const seeds = tracks.slice(0, 5),
          excluded = new Set(tracks.map(key)),
          usual = new Set(s.artists.map((x) => norm(x.label)));
        const r = { ...interpret(""), count: 20, intensity: outside ? 4 : 2 };
        const groups = generate(r, { ...state(), entries }, seeds);
        for (const g of groups)
          g.rows = g.rows.filter(
            (x) =>
              !excluded.has(key(x.t)) &&
              (!outside || !usual.has(norm(x.t.artist))),
          );
        const picks = refine(groups).map((x) => x.t);
        actions.replaceChildren(
          txt(
            picks.length
              ? picks
                  .slice(0, 5)
                  .map((t) => t.title)
                  .join(" · ")
              : "No matching local alternatives. Try Mood Studio with optional online suggestions.",
          ),
        );
        if (picks.length)
          actions.append(
            row(
              btn("Play mix · " + picks.length, () => play(picks)),
              btn("Save mix", () => save("DNA mix", picks)),
            ),
          );
      };
      content.append(
        group(
          "Make music from these plays",
          txt(
            "Local mixes use the leading songs and available artist or genre matches. Artist radio can send individual artist and genre searches.",
          ),
          row(
            btn("Local DNA mix", () => mix(false)),
            btn("Outside top credits", () => mix(true)),
            btn("Mood Studio", () => studio(tracks.slice(0, 5))),
            btn("Rediscover", ui.rediscover),
          ),
          actions,
          row(
            ...s.artists
              .slice(0, 3)
              .filter((a) => allowed(a.value, p))
              .map((a) =>
                btn("Explore " + a.label, () =>
                  discover([a.value], null, "Artist Radio"),
                ),
              ),
          ),
        ),
      );
    }
    if (s.aura) {
      const frame = node(
        "div",
        "identity-art",
        artwork(s.aura),
        node(
          "div",
          "stack",
          heading(s.aura.name),
          txt(s.aura.reason),
          txt("Creative listening artwork. No psychological assessment."),
        ),
      );
      content.append(frame);
    } else
      content.append(
        txt("Music Aura needs at least three recorded plays in this period."),
      );
    if (s.identities.length)
      for (const identity of s.identities)
        content.append(heading(identity.name), txt(identity.evidence + "."));
    else
      content.append(
        txt(
          s.n < 10
            ? "Listening Personality needs at least ten plays."
            : "No listening pattern reached a personality threshold.",
        ),
      );
    content.append(
      group(
        "Discovery and diversity",
        txt(
          s.songCount +
            " distinct recordings (" +
            ratio(s.songCount, s.n) +
            " of plays) · " +
            s.repeats +
            " repeat plays within this period",
        ),
        txt(
          s.artistCount +
            " distinct credits across " +
            s.knownArtists +
            " credited plays (" +
            ratio(s.artistCount, s.knownArtists) +
            ") · " +
            s.knownCreditPlays +
            " plays with a previously observed credit",
        ),
        txt(
          s.newSongs +
            " recordings and " +
            s.newArtists +
            " credits first seen in retained history. This may include music you already knew.",
        ),
        txt("First recorded here · " + (s.discoveries.join(" · ") || "None")),
        txt("New credits · " + (s.credits.join(" · ") || "None")),
      ),
      group(
        "Genres, languages and playlist context",
        txt(
          "Genre known for " +
            s.knownGenre +
            "/" +
            s.n +
            " · " +
            dist(s.genres),
        ),
        txt(
          "Language known for " +
            s.knownLanguage +
            "/" +
            s.n +
            " · " +
            dist(s.languages),
        ),
        txt(
          "Current playlist title suggests categories for " +
            s.tagged +
            "/" +
            s.n +
            " plays. Multiple tags can apply. These are playlist associations only.",
        ),
        txt(dist(s.tags)),
      ),
    );
    const activity = group(
      "Listening patterns",
      txt("Local start time · " + dist(s.times)),
      txt("Night 00–06 · Morning 06–12 · Afternoon 12–18 · Evening 18–24"),
      txt(
        "Most active day · " +
          date(Date.parse(s.peak.label + "T12:00:00")) +
          " · " +
          s.peak.count +
          " plays",
      ),
    );
    if (kind === "weekly" || kind === "yearly") {
      const d = new Date(s.start);
      while (+d < s.end && +d <= now) {
        const k = calendar(+d).slice(0, kind === "weekly" ? 10 : 7);
        activity.append(
          txt(
            k +
              " · " +
              ((kind === "weekly" ? s.days : s.months)[k] || 0) +
              " recorded plays",
          ),
        );
        if (kind === "weekly") d.setDate(d.getDate() + 1);
        else d.setMonth(d.getMonth() + 1);
      }
      activity.open = true;
    }
    content.append(activity);
    if (b?.n) {
      const comparison = group(
        "Compared with the preceding period",
        txt(interval(b, now) + " · " + b.n + " plays · " + duration(b.seconds)),
        txt(
          "Change · " +
            (s.n - b.n) +
            " recorded plays. Current calendar periods may be incomplete.",
        ),
        txt(
          "Leading credit · " +
            (b.artists[0]?.label || "Unknown") +
            " → " +
            (s.artists[0]?.label || "Unknown"),
        ),
        txt(
          "Leading genre · " +
            (b.genres[0]?.label || "Unknown") +
            " → " +
            (s.genres[0]?.label || "Unknown"),
        ),
        txt("Distinct recordings · " + b.songCount + " → " + s.songCount),
      );
      if (b.aura && s.aura)
        comparison.append(
          node(
            "div",
            "identity-art",
            artwork(b.aura),
            txt("Previous aura · " + b.aura.name + " → " + s.aura.name),
          ),
        );
      content.append(comparison);
    } else if (b)
      content.append(
        txt("No retained plays in the preceding period for comparison."),
      );
    const milestones = [
      s.n >= 10 && "Ten recorded plays",
      s.songCount >= 100 && "100 distinct recordings",
      s.artistCount >= 50 && "50 distinct credits",
      s.longest >= 2 && "Consecutive listening days",
      s.languages.length >= 3 && "Three language labels",
    ].filter(Boolean);
    if (milestones.length)
      content.append(
        group("Personal records this period", ...milestones.map(txt)),
      );
    const types = [
      "Music DNA",
      ...(s.aura ? ["Music Aura"] : []),
      ...(s.identities.length ? ["Listening Personality"] : []),
      ...(rewind ? [periods[kind]] : []),
    ];
    const type = select("Card type", types, rewind ? periods[kind] : types[0]),
      size = select("Card size", Object.keys(sizes), "Square");
    const stats = [
      ["Plays", s.n + " plays"],
      ["Recording count", s.songCount + " distinct recordings"],
      ["Measured time", duration(s.seconds) + " measured playback"],
      ["Active days", s.active + " active days"],
    ].map(([name, value], i) => ({
      name,
      value,
      box: field(name, i < 2, "checkbox"),
    }));
    const preview = node("div", "stack");
    const share = group(
      "Preview or share a card",
      txt(
        "Only the visible card leaves this page when you choose to share. No track names or exact listening times.",
      ),
      row(type, size),
      row(...stats.map((x) => label(x.name, x.box))),
      preview,
    );
    const render = () => {
      const values = stats.filter((x) => x.box.checked).map((x) => x.value);
      const canvas = card({
        type: type.value,
        size: size.value,
        period: title,
        aura: s.aura,
        identity: s.identities[0],
        stats: values,
      });
      canvas.className = "identity-card";
      canvas.setAttribute("role", "img");
      canvas.setAttribute(
        "aria-label",
        [
          type.value,
          title,
          type.value === "Music Aura"
            ? s.aura.name
            : type.value === "Listening Personality"
              ? s.identities[0].name
              : "",
          ...values,
        ]
          .filter(Boolean)
          .join(" · "),
      );
      const download = btn("Download PNG", async () => {
        const file = await png(canvas);
        if (job.aborted) return;
        const url = URL.createObjectURL(file),
          a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      });
      const controls = row(download);
      preview.replaceChildren(canvas, controls);
      if (navigator.share && navigator.canShare)
        png(canvas)
          .then((file) => {
            if (canvas.isConnected && navigator.canShare({ files: [file] }))
              controls.append(
                btn("Share image", () => navigator.share({ files: [file] })),
              );
          })
          .catch(() => {});
    };
    share.ontoggle = () => {
      if (share.open) render();
    };
    share.onchange = render;
    content.append(share);
  };
  const reset = () => {
    anchor = undefined;
    refresh();
  };
  period.onchange = reset;
  past.onchange = () => {
    anchor = past.value ? Number(past.value) : undefined;
    refresh();
  };
  body.append(
    row(
      period,
      past,
      btn("Recalculate", () => {
        cache.clear();
        return refresh();
      }),
    ),
    status,
    content,
    row(
      btn("Listening history", recent),
      btn("Privacy settings", privacy),
      btn("Clear listening history", () => erase(reset)),
    ),
  );
  window.addEventListener(
    "music-identity-change",
    (event) => {
      // Leave the current preview alone during a local playback checkpoint.
      // Deletions, preference changes and other tabs always replace it.
      if (event.detail?.playback && content.querySelector("details")) {
        status.textContent =
          "Playback updated. Recalculate to include the latest activity.";
        return;
      }
      controller?.abort();
      content.replaceChildren();
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!signal.aborted) refresh();
      }, 80);
    },
    { signal },
  );
  return refresh();
}
