import { get, write, uid } from "./storage.js";
import { canRecord } from "./privacy.js";
import { DAY, clusters, allowed } from "./discovery.js";
import { unique, key, norm } from "./music.js";
import { interpret, taxonomy, categories } from "./classification.js";
import { generate, refine, accepts, retrieve, terms, genres } from "./mood.js";
import { communityRankings } from "./intelligence-client.js";
const store = "mood-v1";
const empty = () => ({ ...interpret(""), warnings: [] });
const split = (s) =>
  s
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
const kept = (data) =>
  data.history
    .filter((e) => e.time > Date.now() - (data.days ?? 30) * DAY)
    .slice(0, 20);
export async function pruneStudio() {
  const data = await get("settings", store);
  if (data && kept(data).length !== data.history.length)
    await write(
      [["settings", { ...data, history: kept(data), rev: uid() }]],
      [["settings", store, data.rev]],
    );
}

export async function studio(ui, initial = []) {
  const {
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
    form,
    exportMenu,
    state,
    archive,
  } = ui;
  const body = view("Mood Studio");
  const { signal, lists, likes } = state();
  let data = (await get("settings", store)) || {
    id: store,
    history: [],
    presets: [],
    days: 0,
  };
  const entries = (await archive()).entries;
  if (signal.aborted) return;
  data.history = kept(data);
  const mixes = entries.find((e) => e.name === "Daily Mixes");
  const sources = [
    { title: "Liked Songs", tracks: likes },
    ...lists,
    ...(mixes
      ? clusters(mixes.tracks).map((m) => ({ title: m.name, tracks: m.tracks }))
      : []),
  ];
  const local = unique([
    ...initial,
    ...sources.flatMap((s) => s.tracks),
  ]).filter((t) => allowed(t, state().prefs));
  const details = (title, ...kids) =>
    node("details", "studio-panel", node("summary", "", title), ...kids);
  const wrap = (s, control) => node("label", "stack", s, control);
  const check = (s, on = false) => field(s, on, "checkbox");
  const message = txt("");
  message.setAttribute("role", "status");
  const prompt = field("Describe your playlist", "", "text", 600);
  prompt.autocomplete = "off";
  prompt.spellcheck = false;
  const editor = node("div", "stack"),
    results = node("div", "stack"),
    saved = node("div", "stack");
  const cancel = btn("Cancel search", () => {
    stop();
    message.textContent = "Cancelled. Previous preview retained.";
  });
  cancel.hidden = true;
  let pending,
    rows = [],
    prior = [],
    selected = new Set(),
    seeds = initial.filter((t) => allowed(t, state().prefs)).slice(0, 100),
    read,
    variation = 0,
    last,
    editId,
    manualName = false;
  const name = field("Playlist name"),
    description = field("Description", "", "text", 2000);
  name.oninput = () => (manualName = true);
  // One short-lived provider pool per open studio. Do not cache private queries.
  let cache;
  async function suggestions(q, prefs, job) {
    if (!navigator.onLine)
      return {
        rows: [],
        errors:
          q.external || q.community
            ? ["Offline. Online suggestions unavailable"]
            : [],
      };
    const cacheable = !prefs.private && !prefs.off;
    const id = JSON.stringify([
      prefs.rev,
      q.external && terms(q, seeds),
      q.community && [q.stages[0] || q.tags[0], seeds.map(key)],
    ]);
    if (cacheable && cache?.id === id && cache.until > Date.now())
      return cache.value;
    const value = await retrieve(q, seeds, prefs, job, {
      community: communityRankings,
    });
    job.throwIfAborted();
    if (cacheable && !value.errors.length && value.rows.length)
      cache = { id, until: Date.now() + 30000, value };
    return value;
  }
  let dirty = false;
  const stop = () => {
    if (pending && !cancel.hidden)
      message.textContent = "Search cancelled. Previous preview retained.";
    pending?.abort();
    pending = null;
    cancel.hidden = true;
  };
  prompt.oninput = () => {
    stop();
    dirty = !!prompt.value.trim();
    message.textContent = dirty
      ? "Choose Interpret to review your description."
      : "";
  };
  async function update(patch, rev = state().prefs.rev) {
    const next = { ...data, ...patch, rev: uid() };
    next.history = kept(next);
    await write(
      [["settings", next]],
      [
        ["settings", store, data.rev],
        ["settings", "prefs", rev],
      ],
    );
    data = next;
    savedViews();
  }
  function suggest(r, n = 0) {
    const names = r.stages.length ? r.stages : r.tags;
    const base = names.length
      ? names.join(r.stages.length ? " → " : " + ")
      : r.genre || r.voice || "Studio";
    return [base + " mix", "My " + base + " session", base + " rotation"][
      n % 3
    ].slice(0, 200);
  }
  function configure(r) {
    stop();
    dirty = false;
    message.textContent = "";
    const picks = {};
    const menu = (dim, title) =>
      select(
        title,
        [
          ["", "Any " + title.toLowerCase()],
          ...taxonomy.filter((x) => x.dimension === dim).map((x) => x.name),
        ],
        "",
      );
    const mood = menu("mood", "Mood"),
      activity = menu("activity", "Activity"),
      context = menu("context", "Context");
    const remaining = new Set(r.tags);
    for (const el of [mood, activity, context])
      for (const item of el.options)
        if (remaining.delete(item.value)) {
          el.value = item.value;
          break;
        }
    const lang = select(
      "Required language",
      [
        ["", "Any language"],
        ["en", "English"],
        ["hi", "Hindi"],
        ["mr", "Marathi"],
      ],
      r.language,
    );
    const count = field("Song count", r.count, "number");
    count.min = 1;
    count.max = 100;
    const minutes = field("Target minutes", r.minutes || "", "number");
    minutes.min = 1;
    minutes.max = 1440;
    const voice = select(
      "Voice",
      [
        ["", "Any voice"],
        ["instrumental", "Instrumental"],
        ["vocals", "Vocals"],
      ],
      r.voice,
    );
    const genre = select(
      "Genre",
      [["", "Any genre"], ...genres],
      genres.find((x) => norm(x) === norm(r.genre)) || "",
    );
    const intensity = select(
      "Discovery intensity",
      [
        "My favourites",
        "Mostly familiar",
        "Balanced",
        "Explore more",
        "Discover something different",
      ].map((s, i) => [String(i), s]),
      String(r.intensity),
    );
    const mixer = details(
      "Mood Mixer · extra categories and emphasis",
      txt(
        "Double gives an editorial preference more influence. It does not measure audio.",
      ),
    );
    const multi = node("div", "studio-grid");
    for (const c of categories) {
      const weight = select(
        "Weight for " + c,
        [
          ["0", "Off"],
          ["1", "Add"],
          ["2", "Double"],
        ],
        String(r.weights[c] === 2 ? 2 : Number(remaining.has(c))),
      );
      picks[c] = weight;
      multi.append(wrap(c, weight));
    }
    mixer.append(multi);
    const stages = Array.from({ length: 4 }, (_, i) =>
      select(
        "Stage " + (i + 1),
        [["", "No stage"], ...categories],
        r.stages[i] || "",
      ),
    );
    const journey = details(
      "Mood Journey · two to four stages",
      txt(
        "Stages replace the single mix with a thematic sequence. No tempo matching.",
      ),
      row(...stages.map((el, i) => wrap("Stage " + (i + 1), el))),
    );
    journey.open = !!r.stages.length;
    mixer.open = remaining.size > 0 || Object.values(r.weights).includes(2);
    const inputs = {};
    const filters = details("Seeds, exclusions and preferences");
    for (const [k, title] of Object.entries({
      artists: "Seed artists",
      songRefs: "Seed song titles",
      avoid: "Exclude artists",
      songs: "Exclude songs",
      versions: "Exclude versions",
      negative: "Exclude categories",
    })) {
      inputs[k] = field(title, r[k].join(", "), "text", 600);
      filters.append(wrap(title, inputs[k]));
    }
    const source = select("Seed playlist", [
      ["", "Choose playlist"],
      ...sources.map((s, i) => [String(i), s.title]),
    ]);
    const picked = node("div", "line");
    const seedQuery = field("Find a local song");
    const matches = node("div", "line");
    function drawSeeds() {
      picked.replaceChildren(
        ...seeds.map((t) =>
          btn("Remove " + t.title + " · " + t.artist, () => {
            seeds = seeds.filter((x) => x !== t);
            drawSeeds();
            describe();
          }),
        ),
      );
    }
    const add = (ts) => {
      seeds = unique([...seeds, ...ts])
        .filter((t) => allowed(t, state().prefs))
        .slice(0, 100);
      drawSeeds();
      describe();
    };
    seedQuery.oninput = () =>
      matches.replaceChildren(
        ...local
          .filter(
            (t) =>
              seedQuery.value &&
              norm(t.title + " " + t.artist).includes(norm(seedQuery.value)),
          )
          .slice(0, 8)
          .map((t) =>
            btn("Seed " + t.title + " · " + t.artist, () => add([t])),
          ),
      );
    drawSeeds();
    filters.append(
      txt(
        "Separate entries with commas. Song titles can match multiple recordings. Pick local songs to disambiguate. Up to 100 seeds.",
      ),
      row(
        source,
        btn("Use playlist", () => {
          if (source.value !== "") add(sources[+source.value].tracks);
        }),
      ),
      seedQuery,
      matches,
      picked,
      row(
        wrap("Genre preference", genre),
        wrap("Required voice", voice),
        wrap("Discovery intensity", intensity),
        wrap("Target minutes · approximate", minutes),
      ),
      txt(
        "Strict language and voice filters exclude unknowns. Versions use recorded labels. Duration only influences tracks with known lengths. Audio energy and BPM are unavailable.",
      ),
    );
    filters.open = !!(
      r.minutes ||
      seeds.length ||
      r.voice ||
      r.genre ||
      Object.values(inputs).some((e) => e.value)
    );
    const external = check("Apple suggestions"),
      community = check("Community evidence");
    const notice = txt("");
    const artistLookup = field(
      "Optional artist to search online",
      "",
      "text",
      80,
    );
    artistLookup.autocomplete = "off";
    const network = details(
      "Optional online suggestions",
      txt(
        "Apple via Netlify receives up to two genre or selected artist terms. General genre suggestions have no verified mood. Community receives the first category and up to four selected song IDs when enabled.",
      ),
      label("Apple suggestions", external),
      wrap(
        "Optional artist search · sent only with Apple suggestions enabled",
        artistLookup,
      ),
      label("Community evidence", community),
      notice,
    );
    community.disabled = !!state().prefs.private;
    const confirmReview = check("I reviewed the interpretation");
    read = () => {
      if (dirty) throw Error("Interpret your description first.");
      const tags = [
        ...new Set(
          [
            mood.value,
            activity.value,
            context.value,
            ...categories.filter((c) => +picks[c].value),
          ].filter(Boolean),
        ),
      ];
      const q = {
        version: 1,
        lookup: external.checked ? artistLookup.value.trim() : "",
        minutes: +minutes.value,
        tags,
        weights: Object.fromEntries(tags.map((c) => [c, +picks[c].value || 1])),
        count: +count.value,
        stages: stages.map((el) => el.value).filter(Boolean),
        language: lang.value,
        voice: voice.value,
        genre: genre.value,
        intensity: +intensity.value,
        external: external.checked,
        community: community.checked,
      };
      for (const [k, e] of Object.entries(inputs)) q[k] = split(e.value);
      q.negative = q.negative.map(
        (v) => categories.find((c) => norm(v) === norm(c)) || v,
      );
      if (q.lookup && !/^[\p{L}\p{N}\p{M} .&’\x27-]{1,80}$/u.test(q.lookup))
        throw Error("Use an artist name without links or contact details.");
      if (q.minutes < 0 || q.minutes > 1440)
        throw Error("Choose a duration up to 1,440 minutes.");
      if (q.negative.some((v) => !categories.includes(v)))
        throw Error(
          "Use category names from Mood Mixer for excluded categories.",
        );
      if (r.warnings?.length && !confirmReview.checked)
        throw Error(
          "Review the interpreted filters and check the confirmation box.",
        );
      if (
        !tags.length &&
        !q.stages.length &&
        !q.artists.length &&
        !q.songRefs.length &&
        !seeds.length &&
        !q.genre &&
        !q.voice &&
        !q.lookup
      )
        throw Error("Choose a mood, activity, stage, genre, voice or seed.");
      if ([...tags, ...q.stages].some((c) => q.negative.includes(c)))
        throw Error("A selected category is also excluded.");
      return q;
    };
    const summary = txt("");
    function describe() {
      stop();
      const q = {
        lookup: artistLookup.value.trim(),
        tags: [
          mood.value,
          activity.value,
          context.value,
          ...categories.filter((c) => +picks[c].value),
        ].filter(Boolean),
        stages: stages.map((e) => e.value).filter(Boolean),
        artists: split(inputs.artists.value),
        genre: genre.value,
      };
      summary.textContent = [...new Set([...q.tags, ...q.stages])].join(" · ");
      notice.textContent =
        "Apple terms · " + (terms(q, seeds).join(", ") || "None");
    }
    editor.oninput = describe;

    const sizes = row(
      ...[10, 20, 30, 50, 100].map((n) =>
        btn(String(n), () => {
          count.value = n;
          describe();
        }),
      ),
    );
    const presetName = field(
      "Preset name",
      data.presets.find((p) => p.id === editId)?.name || "",
    );
    const preset = details(
      "Save these settings as a preset",
      txt(
        "Saves filters, typed references, exclusions and selected songs locally. The description and original prompt are omitted.",
      ),
      presetName,
      btn(editId ? "Update preset" : "Save preset", async () => {
        const q = read();
        if (!presetName.value.trim()) throw Error("Enter a preset name.");
        const item = {
          id: editId || uid(),
          name: presetName.value.trim(),
          q: stored(q),
          seeds,
        };
        await update({
          presets: [item, ...data.presets.filter((p) => p.id !== item.id)],
        });
        editId = undefined;
        configure(q);
      }),
    );
    preset.open = !!editId;
    editor.replaceChildren(
      row(
        wrap("Mood", mood),
        wrap("Activity", activity),
        wrap("Context", context),
        wrap("Language", lang),
      ),
      row(wrap("Songs", count), sizes),
      summary,
      ...(r.warnings || []).map(txt),
      r.warnings?.length
        ? label("I reviewed the interpretation", confirmReview)
        : node("span", ""),
      mixer,
      journey,
      filters,
      network,
      preset,
      row(
        btn("Generate playlist", () => run(), "primary"),
        cancel,
      ),
    );
    describe();
  }
  function stored(q) {
    return {
      ...q,
      artists: [...new Set([...q.artists, ...(q.lookup ? [q.lookup] : [])])],
      lookup: "",
      external: false,
      community: false,
      warnings: [],
    };
  }
  function snapshot() {
    return {
      rows,
      last,
      name: name.value,
      description: description.value,
      seeds,
      manualName,
    };
  }
  function remember() {
    prior = [snapshot(), ...prior.slice(0, 9)];
  }
  function change(next) {
    stop();
    remember();
    rows = next;
    selected.clear();
    draw();
  }
  async function run(mode = "all", index = -1) {
    stop();
    let controller;
    try {
      const q = read();
      const st = { ...state(), entries };
      if (!Number.isInteger(q.count) || q.count < 1 || q.count > 100)
        throw Error("Choose 1–100 songs.");
      if (q.stages.length === 1 || q.stages.length > q.count)
        throw Error("Choose at least two stages and allow one song per stage.");
      if (
        q.avoid.some((a) => /^(?:english|hindi|marathi|मराठी|हिंदी)$/i.test(a))
      )
        throw Error(
          "For language exclusions, choose a required language and clear the language from excluded artists.",
        );
      if (seeds.some((t) => !allowed(t, st.prefs)))
        throw Error("Remove hidden or rejected seeds before generating.");
      const rev = st.prefs.rev;
      const keep = (x) =>
        x.locked ||
        (mode === "stage" && x.index !== index) ||
        (mode === "selected" && !selected.has(key(x.t))) ||
        mode === "add";
      if (
        mode === "selected" &&
        !rows.some((x) => selected.has(key(x.t)) && !x.locked)
      )
        throw Error("Select an unlocked song.");
      if (mode !== "all") {
        if (!last) throw Error("Generate a playlist first.");
        if (JSON.stringify(q.stages) !== JSON.stringify(last.stages))
          throw Error("Generate the full journey after changing stages.");
        q.count = mode === "add" ? Math.min(100, rows.length + 5) : last.count;
      }
      if (
        rows.some(
          (x) =>
            keep(x) &&
            (!accepts(x, q, st.prefs) || x.stage !== (q.stages[x.index] || "")),
        )
      )
        throw Error(
          "A retained song conflicts with these settings. Unlock or remove it first.",
        );
      controller = pending = new AbortController();
      const job = AbortSignal.any([signal, controller.signal]);
      cancel.hidden = false;
      message.textContent = "Finding eligible tracks…";
      const result = await suggestions(q, st.prefs, job);
      if (job.aborted) return;
      if (state().prefs.rev !== rev)
        throw Error("Settings changed. Retry generation.");
      const groups = generate(
        q,
        st,
        seeds,
        result.rows,
        rows,
        rows.length ? ++variation : 0,
      );
      if (mode === "selected" || mode === "stage") {
        groups.forEach(
          (g, i) => (g.amount = rows.filter((x) => x.index === i).length),
        );
        const used = new Set(rows.map((x) => key(x.t)));
        for (const g of groups)
          g.rows = g.rows.filter((x) => !used.has(key(x.t)));
      }
      let next = refine(groups, rows, (x) => !keep(x), mode === "add");
      if (mode === "selected" || mode === "stage") {
        const replacements = groups.map((g, i) =>
          next.filter((x) => x.index === i && !rows.includes(x)),
        );
        next = rows.map((x) =>
          keep(x) ? x : replacements[x.index].shift() || x,
        );
      }
      if (next.some((x) => !accepts(x, q, st.prefs)))
        throw Error(
          "Not enough replacements meet the new filters. Previous preview retained.",
        );
      if (!next.length && result.errors.length)
        throw Error(
          result.errors.join(" · ") +
            ". Previous preview retained. Retry or broaden your filters.",
        );
      if (
        !next.length ||
        ((mode !== "all" || result.errors.length) &&
          next.length <= rows.length &&
          next.every((x) => rows.includes(x)))
      )
        throw Error(
          "No additional matches. Previous preview retained. Try another category or broaden the filters.",
        );
      if (result.errors.length && rows.length)
        throw Error(
          "Provider unavailable. Previous preview retained. Retry or disable online suggestions.",
        );
      remember();
      rows = next;
      last = q;
      selected.clear();
      if (!manualName) name.value = suggest(q);
      if (mode === "add")
        editor.querySelector('input[aria-label="Song count"]').value = q.count;
      message.textContent =
        result.errors.join(" · ") ||
        "Preview updated. Playback has not been verified.";
      if (!navigator.onLine)
        message.textContent += " Offline. Playback requires a connection.";
      draw();
      if (canRecord(st.prefs) && data.days) {
        const item = { id: uid(), time: Date.now(), q: stored(q), seeds, rows };
        await update({ history: [item, ...data.history] }, rev).catch(
          () =>
            (message.textContent =
              "Preview ready. History could not be saved. Reopen to check storage or changes in another tab."),
        );
      }
    } catch (e) {
      if (e.name !== "AbortError") message.textContent = e.message;
    } finally {
      if (controller && pending === controller) {
        pending = null;
        cancel.hidden = true;
      }
    }
  }
  function draw() {
    results.replaceChildren();
    const tracks = rows.map((x) => x.t);
    const undo = btn("Undo change", () => {
      stop();
      const prev = prior.shift();
      if (prev) {
        rows = prev.rows;
        last = prev.last;
        seeds = prev.seeds;
        manualName = prev.manualName;
        name.value = prev.name;
        description.value = prev.description;
        selected.clear();
        configure(last || empty());
        draw();
      }
    });
    undo.disabled = !prior.length;
    if (!rows.length) {
      if (prior.length) results.append(undo);
      return;
    }
    const known = tracks.filter((t) => t.duration);
    const playlist = () => ({
      ...create(name.value.trim() || suggest(last), tracks),
      description: description.value,
    });
    results.append(
      heading("Preview · " + rows.length + " of " + last.count),
      txt(
        (rows.length < last.count
          ? "Limited results. Broaden filters or add seeds. "
          : "") +
          (known.length
            ? "Known duration · " +
              Math.round(known.reduce((sum, t) => sum + t.duration, 0) / 60) +
              " min across " +
              known.length +
              " of " +
              rows.length +
              ". "
            : "Duration unavailable. ") +
          (!navigator.onLine ? "Offline. Playback needs a connection." : ""),
      ),
      row(
        btn("Play playlist", () => play(tracks)),
        btn("Shuffle", () => play(shuffle(tracks))),
        btn("Alternative version", () => run()),
        btn("Replace selected", () => run("selected")),
        btn("Add five", () => run("add")),
        undo,
      ),
      row(
        name,
        btn("Suggest another name", () => {
          name.value = suggest(last, ++variation);
          manualName = true;
        }),
      ),
      description,
      row(
        btn("Save or add to playlist", () => form(playlist(), true), "primary"),
        btn("Export options", () => results.append(exportMenu(playlist()))),
      ),
      txt(
        "Save to choose a folder. The library editor offers sharing, contribution controls, Smart Shuffle, Extend and radio.",
      ),
    );
    for (const [index, stage] of (last.stages.length
      ? last.stages
      : [""]
    ).entries()) {
      const part = rows.filter((x) => x.index === index);
      if (stage)
        results.append(
          row(
            heading(stage + " · " + part.length),
            btn("Regenerate stage " + (index + 1), () => run("stage", index)),
          ),
        );
      for (const x of part) {
        const t = x.t,
          id = key(t),
          i = rows.indexOf(x);
        const pick = check("Select " + t.title, selected.has(id));
        pick.disabled = !!x.locked;
        pick.onchange = () =>
          pick.checked ? selected.add(id) : selected.delete(id);
        const move = (offset) => {
          const a = rows.slice();
          if (a[i + offset]?.index !== index) return;
          [a[i], a[i + offset]] = [a[i + offset], a[i]];
          change(a);
        };
        const card = songRow(
          t,
          () => play([t]),
          pick,
          btn(x.locked ? "Unlock" : "Lock", () =>
            change(
              rows.map((v) => (x === v ? { ...v, locked: !v.locked } : v)),
            ),
          ),
          !x.locked &&
            btn("Replace", () => {
              selected = new Set([id]);
              return run("selected");
            }),
          !x.locked && btn("Remove", () => change(rows.filter((v) => v !== x))),
          btn("Up", () => move(-1)),
          btn("Down", () => move(1)),
        );
        card.querySelector(".grow").append(txt(x.reason + " · " + x.origin));
        results.append(card);
      }
    }
  }
  function savedViews() {
    const panel = details("Saved presets and generation history");
    const days = select(
      "Generation history retention",
      [
        [0, "Off"],
        [7, "7 days"],
        [30, "30 days"],
        [90, "90 days"],
      ],
      String(data.days),
    );
    panel.append(
      txt(
        "Up to 20 previews, including filters, typed references and seeds. No raw prompt. Private listening and disabled history pause recording.",
      ),
      row(
        days,
        btn("Apply retention", () =>
          update({
            days: +days.value,
            history: +days.value ? data.history : [],
          }),
        ),
        btn("Clear generation history", () => update({ history: [] })),
      ),
    );
    for (const item of data.presets) {
      const open = () => {
        prompt.value = "";
        editId = item.id;
        seeds = item.seeds;
        configure(item.q);
        editor.scrollIntoView({ block: "start" });
      };
      panel.append(
        row(
          heading(item.name),
          btn("Edit or rename", open),
          btn("Run preset", () => {
            open();
            return run();
          }),
          btn("Duplicate", () =>
            update({
              presets: [
                ...data.presets,
                { ...item, id: uid(), name: item.name + " copy" },
              ],
            }),
          ),
          btn("Delete preset", () =>
            update({ presets: data.presets.filter((p) => p !== item) }),
          ),
        ),
      );
    }
    for (const item of data.history) {
      panel.append(
        row(
          txt(
            new Date(item.time).toLocaleString() +
              " · " +
              suggest(item.q) +
              " · " +
              (item.q.language || "Any language"),
          ),
          btn("Reopen preview", () => {
            remember();
            prompt.value = "";
            manualName = false;
            selected.clear();
            last = item.q;
            rows = item.rows.filter((x) => allowed(x.t, state().prefs));
            seeds = item.seeds;
            name.value = suggest(last);
            description.value = "";
            editId = undefined;
            configure(last);
            draw();
          }),
          btn("Delete result", () =>
            update({ history: data.history.filter((h) => h !== item) }),
          ),
        ),
      );
    }
    panel.open = !!saved.firstChild?.open;
    saved.replaceChildren(panel);
  }
  body.append(
    txt(
      "Choose a mood or describe a mix. Interpretation uses local phrase rules. Editorial picks are suggestions, not audio measurements.",
    ),
    row(
      prompt,
      btn("Interpret", () => {
        editId = undefined;
        configure(interpret(prompt.value));
      }),
    ),
    txt(
      "Try “calm instrumental music for studying” or “energetic songs for a gym session”.",
    ),
    editor,
    message,
    results,
    saved,
  );
  prompt.onkeydown = (e) => {
    if (e.key === "Enter") {
      editId = undefined;
      configure(interpret(prompt.value));
    }
  };
  configure(empty());
  savedViews();
}
