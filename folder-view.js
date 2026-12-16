import { folderRecord } from "./folders.js";
import { norm } from "./identity.js";
import { cover, pack, saveFile } from "./portable.js";
export function folderView({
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
  reopen,
  publish,
}) {
  const selected = new Set();
  const query = field("Search folders"),
    sort = select("Sort folders", ["Name", "Modified", "Created", "Playlists"]),
    out = node("div", "stack");
  const members = (f) =>
    f.playlistIds.map((id) => lists.find((p) => p.id === id)).filter(Boolean);
  function details(f = folderRecord("")) {
    const name = field("Folder name", f.name),
      desc = field("Folder description", f.description, "text", 2000),
      file = field("Folder artwork", "", "file"),
      style = select(
        "Folder cover",
        [
          "Auto",
          "Iris",
          "Lagoon",
          "Ember",
          ...(f.cover.startsWith("data:") ? ["Custom"] : []),
        ],
        f.cover.startsWith("data:") ? "Custom" : f.cover,
      );
    file.accept = "image/png,image/jpeg,image/webp";
    const old = folders.find((x) => x.id === f.id);
    const guard = ["folders", f.id, old?.rev];
    async function save(next, ops = [], guards = []) {
      if (
        !next.name.trim() ||
        folders.some((x) => x.id !== next.id && x.name === next.name)
      )
        throw Error("Choose a unique folder name");
      await commit([["folders", version(next)], ...ops], [guard, ...guards]);
      reopen();
    }
    const body = view(
      old ? f.name : "New folder",
      row(name, desc),
      row(style, file),
      row(
        btn(
          "Save folder",
          async () =>
            save({
              ...f,
              name: name.value.trim(),
              description: desc.value,
              cover: file.files.length
                ? await cover(file.files[0])
                : style.value === "Custom"
                  ? f.cover
                  : style.value,
            }),
          "primary",
        ),
        btn("Back to folders", reopen),
      ),
    );
    if (!old) return;
    const ps = members(f);
    async function remove(trash) {
      if (
        !confirm(
          trash
            ? "Delete folder and move its playlists to trash? Published snapshots stay online."
            : "Delete folder and keep all playlists in My Library? Published snapshots stay online.",
        )
      )
        return;
      await commit(
        [
          ["folders", f.id],
          ...ps.flatMap((p) =>
            trash
              ? [
                  ["playlists", p.id],
                  ["trash", { ...p, folderId: null }],
                ]
              : [["playlists", version({ ...p, folderId: null })]],
          ),
        ],
        [guard, ...ps.map((p) => ["playlists", p.id, p.rev])],
      );
      reopen();
    }
    body.append(
      row(
        btn("Share folder", () => publish("folder", [], [f])),
        btn("Duplicate folder", () => {
          const copies = ps.map((p) =>
            version({
              ...create(p.title, p.tracks),
              cover: p.cover,
              description: p.description,
            }),
          );
          const copy = {
            ...folderRecord(f.name.slice(0, 180) + " copy"),
            description: f.description,
            cover: f.cover,
            playlistIds: copies.map((p) => p.id),
          };
          let i = 2;
          while (folders.some((x) => x.name === copy.name))
            copy.name = f.name.slice(0, 180) + " copy " + i++;
          return save(
            copy,
            copies.map((p) => ["playlists", { ...p, folderId: copy.id }]),
            ps.map((p) => ["playlists", p.id, p.rev]),
          );
        }),
        btn("Export folder", () =>
          saveFile(
            pack(ps, [], [], {}, false, [f], true),
            "PlaylistBridge.pbfolder",
          ),
        ),
      ),
      row(
        btn("Delete folder · keep playlists", () => remove(false)),
        btn("Delete folder · trash playlists", () => remove(true)),
      ),
      txt(
        ps.length
          ? "Move playlists here using My Library → Move to folder."
          : "Empty folder. Select playlists in My Library and choose Move to folder.",
      ),
    );
    ps.forEach((p, i) => {
      function move(j) {
        const ids = f.playlistIds.slice();
        ids.splice(j, 0, ...ids.splice(i, 1));
        return save({ ...f, playlistIds: ids });
      }
      body.append(
        row(
          btn(p.title, () => edit(p), "title"),
          i > 0 && btn("↑", () => move(i - 1)),
          i < ps.length - 1 && btn("↓", () => move(i + 1)),
        ),
      );
    });
  }
  function draw() {
    out.replaceChildren();
    for (const f of folders
      .filter((f) =>
        norm(f.name + " " + f.description).includes(norm(query.value)),
      )
      .sort(
        (a, b) =>
          [
            a.name.localeCompare(b.name),
            b.time - a.time,
            b.created - a.created,
            b.playlistIds.length - a.playlistIds.length,
          ][sort.selectedIndex],
      )) {
      const check = field(
        "Select folder " + f.name,
        selected.has(f),
        "checkbox",
      );
      check.onchange = () =>
        check.checked ? selected.add(f) : selected.delete(f);
      out.append(
        row(
          check,
          artwork({ ...f, tracks: [] }),
          btn(f.name, () => details(f), "title"),
          txt(f.playlistIds.length + " playlists · " + f.description),
        ),
      );
    }
  }
  query.oninput = sort.onchange = safe(draw);
  view(
    "Folders",
    row(
      btn("+ Folder", () => details(), "primary"),
      btn("Share selected folders", () => {
        if (!selected.size) throw Error("Select folders first");
        return publish("collection", [], [...selected]);
      }),
      query,
      sort,
    ),
    out,
  );
  draw();
}
