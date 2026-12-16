import { el, link, urlFor, api, button } from "./sharing-client.js";
const root = document.querySelector("#cloudPublic"),
  grid = el("div"),
  status = el("p");
grid.className = "tilesGrid";
status.setAttribute("role", "status");
function filter(label, type = "search") {
  const n = el("input");
  n.type = type;
  n.placeholder = label;
  n.setAttribute("aria-label", label);
  if (type === "number") n.min = 0;
  return n;
}
const search = filter("Title or category"),
  tracks = filter("Minimum tracks", "number"),
  lists = filter("Minimum playlists", "number");
const kind = el(
    "select",
    new Option("Collections", "collections"),
    new Option("Playlists", "playlists"),
  ),
  sort = el(
    "select",
    new Option("Recent", "recent"),
    new Option("Popular · raw opens", "popular"),
  );
kind.setAttribute("aria-label", "Content type");
sort.setAttribute("aria-label", "Sort public shares");
let cursor = "",
  entries = [],
  version = 0;
function draw() {
  grid.replaceChildren();
  for (const m of entries) {
    if (
      m.visibility !== "public" ||
      m.state !== "active" ||
      m.trackCount < Number(tracks.value) ||
      m.playlistCount < Number(lists.value) ||
      !(m.name + " " + m.category)
        .toLowerCase()
        .includes(search.value.toLowerCase())
    )
      continue;
    grid.append(
      el(
        "article",
        el("h3", m.name),
        el("p", m.publicDescription),
        el(
          "p",
          m.category +
            " · " +
            m.playlistCount +
            " playlists · " +
            m.trackCount +
            " tracks · " +
            m.opens +
            " opens",
        ),
        link("Open collection", urlFor(m)),
      ),
    );
  }
  status.textContent =
    grid.children.length + " matches in " + entries.length + " loaded shares";
}
async function load(reset = false) {
  const v = ++version;
  if (reset) {
    entries = [];
    cursor = "";
    grid.replaceChildren();
  }
  status.textContent = "Loading public music…";
  try {
    const data = await api(
      "community/" + kind.value + "?sort=" + sort.value + "&cursor=" + cursor,
    );
    if (v !== version) return;
    entries.push(...data.rows);
    cursor = data.cursor;
    more.hidden = !cursor;
    draw();
  } catch {
    status.textContent = "Public collection discovery unavailable.";
    more.hidden = true;
  }
}
const more = button("Load more public shares", () => load(), status);
search.oninput = tracks.oninput = lists.oninput = draw;
kind.onchange = sort.onchange = () => load(true);
root.append(
  el("h2", "Public shares"),
  kind,
  sort,
  search,
  lists,
  tracks,
  status,
  grid,
  more,
);
load();
