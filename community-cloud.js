import { el, link, urlFor, api, button } from "./sharing-client.js";
import { dimensions, matches, ranked, eligible, tags } from "./community.js";
import { feedback, actions, interests, byline } from "./community-local.js";
const root = document.querySelector("#cloudPublic"),
  status = el("p"),
  grid = el("div"),
  filters = el("details", el("summary", "Filter collections"));
grid.className = "tilesGrid";
status.setAttribute("role", "status");
const controls = {};
function field(key, label, options, type = "search") {
  const n = options
    ? el("select", ...options.map((x) => new Option(x || "Any", x)))
    : el("input");
  if (!options) {
    n.type = type;
    n.placeholder = label;
    if (type === "number") n.min = 0;
  }
  n.setAttribute("aria-label", label);
  controls[key] = n;
  return el("label", label, " ", n);
}
const views = [
  "Recent",
  "Selections",
  "Weekly",
  "Hidden Gems",
  "Updated",
  "Folders",
  ...Object.keys(dimensions),
  "For you",
  "Bookmark",
  "Favourite",
  "Explored",
  "Dismiss",
];
root.append(
  field("view", "Explore", views),
  field("search", "Title, creator or tag"),
  filters,
);
for (const [k, a] of Object.entries(dimensions))
  filters.append(field(k, k, ["", ...a]));
filters.append(
  field("kind", "Type", ["", "folder", "playlist", "collection"]),
  field("min", "Minimum tracks", null, "number"),
  field("max", "Maximum tracks", null, "number"),
  field("date", "Date field", ["createdAt", "updatedAt"]),
  field("since", "Since", null, "date"),
);
let rows = [],
  cursor = "",
  state = {},
  timer,
  flight,
  order = "",
  loadedAt = 0,
  version = 0;
const btn = (s, f) => button(s, f, status);
const more = btn("Load more", () => load(false)),
  retry = btn("Retry", () => load(true));
root.append(
  btn("Refresh", () => load(true)),
  btn("Clear filters", () => {
    for (const n of Object.values(controls))
      n.tagName === "SELECT" ? (n.selectedIndex = 0) : (n.value = "");
    refresh();
  }),
  btn("Clear local community data", async () => {
    if (
      confirm(
        "Remove bookmarks, favourites, dismissals and recently explored links?",
      )
    ) {
      state = await feedback("clear");
      draw();
    }
  }),
  el(
    "p",
    "Automatic selections from loaded public shares. Weekly and Hidden Gems rotate for variety. For you uses local tastes and favourites when enabled. Bookmarks and feedback stay on this device.",
  ),
  status,
  grid,
  more,
  retry,
);
async function draw() {
  const current = ++version;
  const f = Object.fromEntries(
      Object.entries(controls).map(([k, n]) => [k, n.value]),
    ),
    v = f.view;
  const liked =
    v === "For you" ? await interests(rows, state).catch(() => []) : [];
  if (current !== version) return;
  document.getElementById("categoryChoices")?.remove();
  grid.replaceChildren();
  const results = ranked(
    rows.filter(
      (m) =>
        matches(m, f) &&
        (!dimensions[v] || dimensions[v].some((t) => tags(m).includes(t))) &&
        (v !== "Folders" || m.kind === "folder") &&
        (state[v]
          ? state[v].includes(m.id)
          : v === "Recent" ||
            v === "Updated" ||
            !state.Dismiss?.includes(m.id)),
    ),
    v,
    Date.now(),
    liked,
  );
  if (state[v])
    results.sort((a, b) => state[v].indexOf(a.m.id) - state[v].indexOf(b.m.id));
  if (dimensions[v]) {
    const groups = el("div");
    for (const label of dimensions[v]) {
      if (results.some(({ m }) => tags(m).includes(label)))
        groups.append(
          btn(label, () => {
            controls[v].value = label;
            filters.open = true;
            draw();
          }),
        );
    }
    grid.before(groups);
    groups.id = "categoryChoices";
  }
  for (const { m, overlap } of results)
    grid.append(
      el(
        "article",
        el("h3", m.name),
        byline(m),
        el("p", m.publicDescription),
        el(
          "p",
          m.kind +
            " · " +
            m.playlistCount +
            " playlists · " +
            m.trackCount +
            " tracks · " +
            new Date(
              v === "Updated" ? m.updatedAt : m.createdAt,
            ).toLocaleDateString(),
        ),
        overlap.length ? el("p", "Matches " + overlap.join(", ")) : null,
        link("Open collection", urlFor(m)),
        actions(m, state, status, (s) => {
          state = s;
          draw();
        }),
      ),
    );
  status.textContent =
    (results.length
      ? results.length + " matches"
      : "No matches. Try another view or clear filters.") +
    " · " +
    rows.length +
    " loaded" +
    (rows.length >= 120
      ? " · Reached the 120-share search limit."
      : cursor
        ? " · Load more to search further."
        : "");
}
function refresh() {
  clearTimeout(timer);
  if (
    (Date.now() - loadedAt > 60000 && !flight) ||
    order !== (controls.view.value === "Updated" ? "updated" : "recent")
  )
    return load(true);
  draw();
}
for (const n of Object.values(controls))
  n.oninput = () => {
    clearTimeout(timer);
    version++;
    timer = setTimeout(refresh, n.type === "search" ? 220 : 0);
  };
async function load(reset) {
  if (flight && !reset) return;
  if (!reset && Date.now() - loadedAt > 60000) reset = true;
  flight?.abort();
  const ctrl = (flight = new AbortController());
  version++;
  if (reset) {
    rows = [];
    cursor = "";
    document.getElementById("categoryChoices")?.remove();
    grid.replaceChildren();
  }
  order = controls.view.value === "Updated" ? "updated" : "recent";
  more.hidden = retry.hidden = true;
  status.textContent = "Loading public music…";
  try {
    const [data, s] = await Promise.all([
      api("community/explore?sort=" + order + "&cursor=" + cursor, {
        signal: ctrl.signal,
      }),
      feedback().catch(() => ({
        Bookmark: [],
        Favourite: [],
        Dismiss: [],
        Explored: [],
      })),
    ]);
    if (ctrl.signal.aborted) return;
    if (reset) loadedAt = Date.now();
    state = s;
    rows.push(...data.rows.filter(eligible));
    cursor = data.cursor;
    more.hidden = !cursor || rows.length >= 120;
    await draw();
  } catch {
    if (!ctrl.signal.aborted) {
      status.textContent =
        "Community unavailable. Your local library is still available.";
      retry.hidden = false;
    }
  } finally {
    if (ctrl === flight) flight = null;
  }
}
addEventListener("pageshow", (e) => {
  if (e.persisted) load(true);
});
load(true);
