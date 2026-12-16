import { request, songId } from "./graph-client.js";
import { track } from "./music.js";
import { taxonomy } from "./classification.js";
export function explorer({
  seed,
  flags,
  signal,
  body,
  btn,
  field,
  select,
  node,
  row,
  txt,
  songRow,
  play,
  add,
}) {
  const title = field("Exact song title", seed.title),
    artist = field("Exact artist", seed.artist);
  const category = select("Graph category", [
    ["", "All categories"],
    ...taxonomy.map((c) => [c.id, c.name]),
  ]);
  const type = select("Relationship display", [
    "Songs",
    "Artists",
    "Categories",
  ]);
  const support = select("Graph confidence", [
    ["0", "Published"],
    ["0.4", "Medium support"],
    ["0.6", "Higher support"],
  ]);
  const panel = node("section", "stack"),
    message = txt(
      "Search sends the song ID. Expand a result to replace the current view.",
    );
  message.setAttribute("role", "status");
  let current,
    serial = 0;
  async function draw(id) {
    const run = ++serial;
    current = id;
    panel.replaceChildren();
    message.textContent = "Loading connections…";
    const params = new URLSearchParams({
      id,
      limit: 10,
      confidence: support.value,
    });
    if (category.value) params.set("category", category.value);
    const result = await request("graph/neighbors?" + params, signal).catch(
      () => null,
    );
    if (run !== serial || signal.aborted) return;
    const group = result?.groups?.[0];
    if (!group?.rows.length) {
      message.textContent =
        "No supported connections · " + (result?.state || "unavailable");
      return;
    }
    message.textContent =
      group.seed.title +
      " · " +
      group.seed.artist +
      (group.fallback ? " · General connections only" : "");
    const viewport = node("div", ""),
      canvas = node("div", "");
    viewport.style.cssText =
      "overflow:auto;max-width:100%;height:330px;min-width:0";
    viewport.tabIndex = 0;
    viewport.setAttribute(
      "aria-label",
      "Scrollable song graph. The same songs are listed below.",
    );
    let scale = 1;
    function zoom(by) {
      scale = by ? Math.min(2, Math.max(0.6, scale * by)) : 1;
      canvas.style.zoom = scale;
    }
    canvas.style.cssText = "width:540px;height:480px;position:relative";
    const center = txt(group.seed.title);
    center.style.cssText =
      "position:absolute;left:210px;top:212px;width:120px;text-align:center;overflow-wrap:anywhere";
    canvas.append(center);
    viewport.append(canvas);
    panel.append(
      row(
        btn("Zoom in", () => zoom(1.2)),
        btn("Zoom out", () => zoom(0.8)),
        btn("Reset graph", () => draw(id)),
      ),
      viewport,
    );
    const items = group.rows.filter(
      (e) => type.value !== "Categories" || e.categories.length,
    );
    for (const [i, e] of items.entries()) {
      const angle = (i * 2 * Math.PI) / items.length,
        x = 190 * Math.cos(angle),
        y = 190 * Math.sin(angle);
      const edge = node("div", "");
      edge.style.cssText =
        "position:absolute;left:270px;top:240px;height:1px;width:190px;opacity:.35;background:currentColor;transform-origin:left;transform:rotate(" +
        angle +
        "rad)";
      const label =
        type.value === "Artists"
          ? e.artist
          : type.value === "Categories"
            ? e.categories.join(", ")
            : e.title;
      const expand = () => draw(e.id),
        button = btn(label, expand);
      button.style.cssText =
        "position:absolute;left:" +
        (215 + x) +
        "px;top:" +
        (220 + y) +
        "px;width:110px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis";
      canvas.prepend(edge);
      canvas.append(button);
      const t = track({
        title: e.title,
        artist: e.artist,
        recordingVersion: e.version,
        featured: e.featured || [],
        provenance: "community",
      });
      panel.append(
        songRow(
          t,
          () => play([t]),
          btn("Expand " + t.title, expand),
          btn("Add", () => add(t)),
        ),
        txt([e.artist, ...e.categories].join(" · ")),
      );
    }
    if (!items.length) message.textContent = "No supported categories.";
    requestAnimationFrame(() => {
      viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
      viewport.scrollTop = 75;
    });
  }
  for (const control of [type, support, category])
    control.onchange = () => current && draw(current);
  body.append(
    row(
      title,
      artist,
      btn("Search graph", async () =>
        draw(await songId({ title: title.value, artist: artist.value })),
      ),
    ),
    row(category, type, support),
    message,
    panel,
  );
  if (flags.journey) {
    const end = field("Destination title"),
      by = field("Destination artist"),
      out = txt("");
    body.append(
      row(
        end,
        by,
        btn("Music Journey", async () => {
          if (!current || !end.value.trim() || !by.value.trim())
            return (out.textContent =
              "Choose a starting song and destination.");
          out.textContent = "Finding a path…";
          const target = await songId({ title: end.value, artist: by.value });
          const data = await request("graph/journey", signal, {
            ids: [current, target],
            confidence: support.value,
          }).catch(() => null);
          out.textContent =
            data?.titles?.join(" → ") ||
            (data?.state === "no-supported-path"
              ? "No supported path within search limits."
              : "Journey unavailable.");
        }),
      ),
      out,
    );
  }
  return songId(seed).then(draw);
}
