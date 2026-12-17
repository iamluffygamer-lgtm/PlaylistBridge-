import { all, get, write, uid } from "./storage.js";
import { secret } from "./sharing-client.js";
import { classify, taxonomy } from "./classification.js";
import { track, norm, rank, profile, key } from "./music.js";
import { candidates, search } from "./providers.js";

const store = "contributionKeys",
  running = new Map();
const sha = async (value) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(value)),
      ),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
export function facts(playlist) {
  const tracks = [];
  for (const t of playlist.tracks) {
    if (["shared", "community"].includes(t.provenance)) continue;
    // Only original input in Artist - Title format is eligible for automatic extraction.
    const match = t.inputLabel?.match(/^(.{1,120}?)\s+[-–—]\s+(.{1,120})$/u);
    if (!match) continue;
    const artist = match[1].trim(),
      title = match[2].trim();
    if (!artist || !title || /[<>@]|https?:|www\./i.test(artist + title))
      continue;
    const [primary, ...featured] = artist.split(
      /\s+(?:ft\.?|feat\.?|featuring)\s+/i,
    );
    if (featured.length <= 3)
      tracks.push({ artist: primary, title, featured, version: "" });
    if (tracks.length === 24) break;
  }
  return tracks;
}
export function inferred(p) {
  return classify(p.title)
    .labels.slice(0, 3)
    .map(({ category, confidence }) => ({
      id: taxonomy.find((c) => c.name === category).id,
      source: "inferred",
      confidence,
    }));
}
async function submit(record) {
  if (running.has(record.id)) return;
  const ctrl = new AbortController();
  running.set(record.id, ctrl);
  const pending = record.pending;
  try {
    const prefs = await get("settings", "prefs");
    if (
      !pending.withdraw &&
      (prefs?.private ||
        (pending.action === "save" &&
          (!prefs?.contribute || prefs.notice !== 2)))
    )
      throw Error("Consent paused");
    const response = await fetch(
      "/api/intelligence/" + (pending.withdraw ? "withdraw" : "contribute"),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + record.token,
          "Idempotency-Key": pending.operation,
        },
        body: JSON.stringify(
          pending.withdraw ? { id: record.receipt } : pending,
        ),
        signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(12000)]),
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
      },
    );
    const json = await response.json();
    if (json.error === "DUPLICATE") {
      record.status = "Duplicate suppressed";
      record.pending = null;
    } else if (
      !response.ok ||
      json.data?.id !== record.receipt ||
      !Number.isInteger(json.data.revision)
    )
      throw Error("Unconfirmed");
    else {
      record.revision = json.data.revision;
      record.status = json.data.state;
      record.pending = null;
      if (record.status !== "active") record.follow = false;
    }
  } catch {
    record.status = ctrl.signal.aborted
      ? "Cancelled · check receipt"
      : "Unconfirmed · retry available";
  } finally {
    running.delete(record.id);
    await saveRecord(record);
  }
}
async function saveRecord(record) {
  const rev = uid();
  await write([[store, { ...record, rev }]], [[store, record.id, record.rev]]);
  record.rev = rev;
}
async function send(p, labels, tracks, follow) {
  if (!tracks.length || !labels.length)
    throw Error("Choose eligible tracks and a category");
  const old = await get(store, p.id);
  if (old?.pending || running.has(p.id))
    throw Error("Resolve the previous request in Contributions first");
  const active =
    old?.status === "active" ||
    (old?.revision > 0 && !["withdrawn", "expired"].includes(old.status));
  const token = active ? old.token : secret();
  const fingerprint = await sha(
    tracks
      .map((t) => JSON.stringify([t.title, t.artist, t.version, t.featured]))
      .sort(),
  );
  const pending = {
    schema: 2,
    notice: 2,
    consent: true,
    classifier: 2,
    action: follow ? "save" : "once",
    operation: uid(),
    revision: active ? old.revision : 0,
    tracks,
    labels,
    fingerprint,
  };
  const record = {
    id: p.id,
    token,
    receipt: await sha(["receipt", token]),
    status: "Pending",
    revision: pending.revision,
    pending,
    follow,
    rev: old?.rev,
    time: Date.now(),
  };
  await saveRecord(record);
  await submit(record);
}
export async function afterMusicEdit(p) {
  const prefs = await get("settings", "prefs");
  if (!prefs?.contribute || prefs.notice !== 2 || prefs.private) return;
  const record = await get(store, p.id);
  if (!record?.follow || record.pending) return;
  const tracks = facts(p),
    labels = inferred(p);
  if (tracks.length && labels.length) await send(p, labels, tracks, true);
}
export function cancelContributions() {
  for (const c of running.values()) c.abort();
}
export async function pauseContributions() {
  cancelContributions();
  for (const record of await all(store))
    if (record.follow) {
      record.follow = false;
      await saveRecord(record);
    }
}
export const communityRankings = candidates([
  {
    name: "community",
    timeout: 6500,
    ttl: 30000,
    search: async (term, signal) => {
      const res = await fetch("/api/intelligence/songs?" + term, {
        signal,
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
      });
      if (!res.ok) throw Error("Community discovery unavailable");
      const { data } = await res.json();
      if (!Array.isArray(data?.rows) || data.rows.length > 25)
        throw Error("Invalid response");
      const requestedCategory = new URLSearchParams(term).get("category");
      return data.rows
        .filter(
          (r) =>
            (!requestedCategory || r.category === requestedCategory) &&
            r.count >= 3 &&
            r.confidence >= 0.2 &&
            r.strength > 0 &&
            taxonomy.some((c) => c.id === r.category),
        )
        .map((r) => ({
          title: r.title,
          artist: r.artist,
          language: r.language || "",
          recordingVersion: r.version,
          provenance: "community",
        }));
    },
  },
]);
export function intelligenceUI({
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
  state,
}) {
  async function contributions() {
    const body = view(
      "Contributions",
      txt(
        "Turning off future sends keeps prior evidence. Withdraw individual receipts below. Cancellation stops this browser waiting. A request may already have committed.",
      ),
      btn("Cancel pending requests", cancelContributions),
    );
    const records = await all(store);
    if (!records.length)
      body.append(
        txt(
          "No receipts on this device. Open a playlist to preview a contribution.",
        ),
      );
    for (const record of records) {
      const actions = row();
      if (record.pending)
        actions.append(
          btn("Retry", async () => {
            await submit(record);
            await contributions();
          }),
        );
      if (record.follow)
        actions.append(
          btn("Stop future sends", async () => {
            record.follow = false;
            await saveRecord(record);
            await contributions();
          }),
        );
      if (record.revision || record.pending)
        if (!["withdrawn", "expired"].includes(record.status))
          actions.append(
            btn("Withdraw observation", async () => {
              if (
                !confirm(
                  "Remove this evidence from future rankings? Corrections require the next worker run.",
                )
              )
                return;
              record.follow = false;
              record.pending = { withdraw: true, operation: uid() };
              await saveRecord(record);
              await submit(record);
              await contributions();
            }),
          );
      body.append(
        heading(find(record.id)?.title || "Removed playlist"),
        txt(record.status),
        actions,
      );
    }
  }
  function preview(p) {
    const { prefs } = state();
    if (prefs.private) throw Error("Turn off private listening to contribute");
    const tracks = facts(p),
      auto = inferred(p);
    const chosen = select("Category", [
      ["", "Use inferred labels"],
      ...taxonomy.map((c) => [c.id, c.name]),
    ]);
    const follow = field(
      "Update this contribution on edits",
      false,
      "checkbox",
    );
    const body = view(
      "Review contribution",
      txt(
        "Notice 2 · Send independent song credits and category labels for community recommendations. Only contribute facts you have permission to redistribute. Song facts can remain in the catalog after evidence withdrawal. Private playlist names, notes, history and sharing keys stay local.",
      ),
      txt(
        "Inferred categories · " +
          (auto.map((l) => l.id + " " + l.confidence).join(", ") || "Unknown"),
      ),
      chosen,
      heading(tracks.length + " eligible tracks"),
      txt(
        "Up to 24 original Artist - Title entries. Provider-only and shared tracks are skipped.",
      ),
    );
    const selected = new Set(tracks);
    for (const t of tracks) {
      const c = field(t.title, true, "checkbox");
      c.onchange = () => (c.checked ? selected.add(t) : selected.delete(t));
      body.append(
        label([t.artist, ...t.featured].join(" feat. ") + " — " + t.title, c),
      );
    }
    if (prefs.contribute && prefs.notice === 2)
      body.append(
        label(
          "Update this contribution on edits using all eligible tracks and inferred labels",
          follow,
        ),
      );
    body.append(
      row(
        btn(
          "Contribute now",
          async () => {
            if (
              follow.checked &&
              (chosen.value || selected.size !== tracks.length)
            )
              throw Error("Use one-time sending for custom selections");
            const labels = chosen.value
              ? [{ id: chosen.value, source: "selected", confidence: 1 }]
              : auto;
            const sending = send(p, labels, [...selected], follow.checked);
            await sending;
            await contributions();
          },
          "primary",
        ),
        btn("Cancel request", cancelContributions),
        btn("Contributions", contributions),
      ),
    );
  }
  async function discover() {
    const body = view("Community discovery"),
      { signal, prefs, lists, likes, historyRows } = state();
    const choice = select("Community category", [
      ["", "Popular across categories"],
      ...taxonomy.map((c) => [c.id, c.dimension + " · " + c.name]),
    ]);
    const language = field("Language code", "", "text", 3);
    const out = node("div", "stack"),
      status = txt(""),
      dest = select("Playlist destination", targets());
    const selected = new Set();
    let generation = 0;
    async function draw(refresh = false, mix = false) {
      const seq = ++generation;
      selected.clear();
      out.replaceChildren();
      status.textContent = "Loading community evidence…";
      const q = new URLSearchParams();
      if (choice.value) q.set("category", choice.value);
      if (language.value.trim()) q.set("language", norm(language.value));
      let rows = [];
      try {
        rows = await communityRankings(
          q.toString(),
          signal,
          refresh,
          !prefs.private,
        );
      } catch {
        status.textContent =
          "Community data unavailable. Discover still supports iTunes.";
      }
      if (signal.aborted || generation !== seq) return;
      const internal = new Set(rows.map(key));
      if (mix && choice.value) {
        try {
          rows = rows.concat(
            await search(
              choice.value,
              signal,
              refresh,
              !prefs.private && !prefs.off,
            ),
          );
        } catch {}
      }
      if (signal.aborted || generation !== seq) return;
      const allowed = [
        ...new Map(rows.reverse().map((t) => [key(t), t])).values(),
      ]
        .reverse()
        .filter(
          (t) =>
            !prefs.hidden?.includes(norm(t.artist)) &&
            !prefs.disliked?.includes(key(t)),
        );
      const personal =
        prefs.off || prefs.private
          ? []
          : rank(
              allowed,
              profile([], lists, likes, historyRows, prefs),
              [],
              prefs,
            ).map((x) => x.t);
      const ordered = [...new Set([...personal, ...allowed])];
      if (!ordered.length) {
        if (status.textContent.startsWith("Loading"))
          status.textContent =
            "Insufficient community evidence for this selection.";
        return;
      }
      status.textContent =
        (personal.length ? "Personalized on this device · " : "") +
        (internal.size
          ? "Community evidence available"
          : "External results only");
      for (const [i, t] of ordered.entries()) {
        const check = field("Select " + t.title, false, "checkbox");
        check.onchange = () =>
          check.checked ? selected.add(t) : selected.delete(t);
        out.append(
          txt(
            internal.has(key(t))
              ? "Community · " + (choice.value || "popular across categories")
              : "iTunes · external search",
          ),
          songRow(t, () => play(ordered.slice(i)), check),
        );
      }
    }
    choice.onchange = safe(() => draw());
    body.append(
      row(
        choice,
        language,
        btn("Refresh community", () => draw(true)),
        btn("Include iTunes results", () => draw(false, true)),
      ),
      status,
      row(
        dest,
        btn("Add selected", () => {
          const p = find(dest.value);
          if (!p || !selected.size)
            throw Error("Choose tracks and a destination");
          return append(p, [...selected]);
        }),
        btn("Create from selection", () => {
          if (!selected.size) throw Error("Select songs");
          form(create("Community picks", [...selected]));
        }),
      ),
      out,
    );
    await draw();
  }
  return { preview, contributions, discover };
}
