import { all, get, write, uid } from "./storage.js";
import {
  api,
  secret,
  validId,
  validToken,
  shareLinks,
  el,
} from "./sharing-client.js";
import { dimensions, tags } from "./community.js";
import { categories, classify } from "./classification.js";
import { colors, saveFile } from "./portable.js";
const store = "shareKeys";
async function keep(record) {
  const next = { ...record, rev: uid() };
  await write([[store, next]], [[store, record.id, record.rev]]);
  record.rev = next.rev;
}
const verify = (record) =>
  api("share/" + record.id + "/verify", {
    method: "POST",
    token: record.token,
  });
const palette = (cover) => (colors.includes(cover) ? cover : "Auto");
function snapshot(lists) {
  return lists.map((p) => ({
    name: p.title,
    cover: palette(p.cover),
    songs: p.tracks.map(
      (t) =>
        t.inputLabel ||
        (t.apple || t.image || t.videoId || t.provenance === "apple"
          ? ""
          : [t.artist, t.title].filter(Boolean).join(" - ")),
    ),
  }));
}
async function sources(source) {
  const lists = new Map((await all("playlists")).map((p) => [p.id, p]));
  const folders = new Map((await all("folders")).map((f) => [f.id, f]));
  const fs = source.folders.map((id) => folders.get(id));
  const ids = [
    ...new Set([...source.lists, ...fs.flatMap((f) => f?.playlistIds || [])]),
  ];
  const ps = ids.map((id) => lists.get(id));
  return {
    missing: fs.includes(undefined) || ps.includes(undefined),
    lists: ps.filter(Boolean),
    first: fs[0] || ps[0],
    stamp: JSON.stringify([...fs, ...ps].map((v) => [v?.id, v?.rev])),
  };
}
async function backup(records) {
  if (
    !confirm(
      "Private management backup. Anyone with this unencrypted file can edit or delete these shares. Store it securely and never send it to recipients. Continue?",
    )
  )
    return;
  saveFile(
    JSON.stringify({
      format: "pbmanagement",
      version: 1,
      origin: location.origin,
      keys: records.map(({ id, token }) => ({ id, token })),
    }),
    "PRIVATE-PlaylistBridge.pbmanagement",
  );
}
export async function restoreKeys(file) {
  if (file.size > 262144) throw Error("Management file too large");
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw Error("Invalid management file");
  }
  if (
    data?.format !== "pbmanagement" ||
    data.version !== 1 ||
    data.origin !== location.origin ||
    !Array.isArray(data.keys) ||
    data.keys.length > 100 ||
    data.keys.some((k) => !validId(k?.id) || !validToken(k.token))
  )
    throw Error("Invalid management file or different site");
  let count = 0;
  for (const { id, token } of data.keys) {
    try {
      const meta = await verify({ id, token });
      if (meta.id !== id || meta.state !== "active") continue;
      const prior = await get(store, id);
      await keep({
        ...prior,
        next: null,
        id,
        token,
        meta,
        state: meta.state,
        revision: meta.revision,
      });
      count++;
    } catch (e) {
      if (![403, 404, 410].includes(e.status)) throw e;
    }
  }
  return (
    count + " restored · " + (data.keys.length - count) + " invalid or revoked"
  );
}
export function sharing({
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
}) {
  let controller;
  function screen(title, ...children) {
    controller?.abort();
    controller = new AbortController();
    return view(title, ...children);
  }
  async function publish(
    kind,
    lists = [],
    folders = [],
    record = null,
    remote = false,
  ) {
    const source = record?.source || {
      lists: lists.map((x) => x.id),
      folders: folders.map((x) => x.id),
    };
    const local = await sources(source);
    const old = record?.meta;
    const initial = local.first;
    const body = screen(
      record
        ? "Update publication"
        : kind === "playlist"
          ? "Share Playlist"
          : kind === "folder"
            ? "Share Folder"
            : "Share Selected Collection",
    );
    const signal = controller.signal;
    const status = txt("Checking cloud sharing…");
    status.setAttribute("role", "status");
    body.append(
      status,
      btn("Cancel", () => {
        controller.abort();
        return record ? mine() : library();
      }),
    );
    let parts = snapshot(local.lists);
    if (remote) {
      parts = await remoteParts(old, signal);
    } else if (local.missing)
      throw Error("Some local items are missing. Reopen My Shares.");
    const name = field(
      "Public title",
      old?.name ||
        (kind === "collection"
          ? "Music collection"
          : initial?.name || initial?.title || ""),
    );
    const desc = field(
      "Public description",
      old?.publicDescription || "",
      "text",
      1000,
    );
    const cover = select(
      "Shared artwork",
      colors,
      old?.cover || palette(initial?.cover),
    );
    const visibility = select(
      "Visibility",
      record ? ["unlisted", "public"] : ["private", "unlisted", "public"],
      old?.visibility === "public" && !old.listed
        ? "unlisted"
        : old?.visibility || "private",
    );
    const category = select(
      "Public category",
      [["", "No category"], ...categories],
      old?.category || "",
    );
    const creator = field(
      "Creator label (optional)",
      old?.details?.creator || "",
      "text",
      48,
    );
    const fields = {};
    const panel = el(
      "details",
      el("summary", "Public tags and creator label"),
      creator,
      el(
        "p",
        "Self-selected label for this link only. Select up to four tags per group.",
      ),
    );
    for (const [k, values] of Object.entries(dimensions)) {
      fields[k] = values.map((v) => [
        v,
        field(v, old?.details?.[k]?.includes(v) || false, "checkbox"),
      ]);
      panel.append(
        el(
          "fieldset",
          el("legend", k),
          ...fields[k].map(([v, n]) => el("label", n, v, " ")),
        ),
      );
    }
    const suggestions = el("p");
    name.addEventListener("input", () => {
      suggestions.textContent =
        "Title suggestions only · " +
        (classify(name.value)
          .labels.map((x) => x.category)
          .join(", ") || "none");
    });
    name.dispatchEvent(new Event("input"));
    const duration = field(
      "Estimated minutes (optional)",
      old?.durationMinutes || "",
      "number",
    );
    duration.min = 1;
    const count = parts.reduce((n, p) => n + p.songs.length, 0);
    const art = el("div");
    cover.onchange = () =>
      art.replaceChildren(artwork({ cover: cover.value, tracks: [] }));
    cover.onchange();
    const preview = node("div", "stack");
    const missing = [];
    for (const [i, p] of parts.entries()) {
      const details = el(
        "details",
        el("summary", p.name + " · " + p.songs.length + " tracks"),
      );
      for (const [j, song] of p.songs.entries()) {
        if (song) details.append(txt(song));
        else {
          const input = field(
            "Your label for track " + (j + 1),
            "",
            "text",
            512,
          );
          missing.push(() => (p.songs[j] = input.value.trim()));
          details.open = true;
          details.append(
            txt("Local reference only · " + local.lists[i].tracks[j].title),
            input,
          );
        }
      }
      preview.append(details);
    }
    if (missing.length)
      preview.prepend(
        txt(
          "Provider-only tracks need your own shareable labels. Reference text stays local.",
        ),
      );
    const submit = btn(
      record ? "Update shared collection" : "Publish snapshot",
      async () => {
        if (visibility.value === "private") return library();
        if (missing.some((fill) => !fill()))
          throw Error("Supply your own text for the highlighted tracks.");
        if (parts.some((p) => p.songs.some((s) => !s.trim() || s.length > 512)))
          throw Error("Track text must contain 1–512 characters.");
        if (
          duration.value &&
          (!Number.isInteger(+duration.value) || +duration.value < 1)
        )
          throw Error("Enter whole minutes.");
        const payload = {
          durationMinutes: duration.value ? Number(duration.value) : null,
          kind,
          visibility: visibility.value,
          name: name.value.trim(),
          cover: cover.value,
          publicDescription: desc.value.trim(),
          category: category.value,
          details: {
            version: 1,
            creator: creator.value.trim(),
            ...Object.fromEntries(
              Object.entries(fields).map(([k, a]) => {
                const selected = a.filter(([, n]) => n.checked).map(([v]) => v);
                if (selected.length > 4)
                  throw Error("Choose up to four tags for " + k);
                return [k, selected];
              }),
            ),
          },
          playlists: parts,
        };
        if (!payload.name) throw Error("Enter a public title");
        if (
          !confirm(
            [
              payload.visibility === "public"
                ? "List publicly in Community?"
                : "Share by unlisted link?",
              payload.name,
              payload.publicDescription,
              payload.details.creator,
              ...tags(payload),
              "Confirm permission to share these details, the displayed playlist names, track text and artwork style.",
            ]
              .filter(Boolean)
              .join("\n"),
          )
        )
          return;
        status.textContent = "Publishing snapshot…";
        if (record) {
          const next = await api("share/" + record.id, {
            method: "PATCH",
            body: payload,
            token: record.token,
            revision: record.revision,
            signal,
          });
          await keep({
            ...record,
            revision: next.revision,
            stamp: remote ? record.stamp : local.stamp,
          });
        } else {
          const pending = {
            id: "pending-" + uid(),
            key: uid(),
            token: secret(),
            source,
            stamp: local.stamp,
            payload,
            state: "pending",
            time: Date.now(),
          };
          await keep(pending);
          submit.disabled = true;
          try {
            await retry(pending, signal);
          } catch (e) {
            status.textContent =
              "Publication not confirmed. Open My Shares to retry the same request.";
            submit.remove();
            throw e;
          }
        }
        await mine();
        notice("Publication confirmed");
      },
      "primary",
    );
    submit.disabled = true;
    body.append(
      row(art, name, cover),
      desc,
      row(visibility, category, duration),
      txt(
        "Public lists this snapshot in Community. Unlisted allows anyone with the link. Copies cannot be recalled.",
      ),
      suggestions,
      panel,
      txt(
        "Private stays on this device. Anyone with an unlisted link can open it. Public shares can appear in Community and search.",
      ),
      txt(
        "Only the text below and the public fields above are shared. Custom photos, provider artwork, private descriptions and history stay local.",
      ),
      heading(parts.length + " playlists · " + count + " tracks"),
      preview,
      txt(
        "Your management key stays on this device. Export a private backup from My Shares. Losing the key may mean losing control of this link.",
      ),
      row(submit, btn("My Shares", mine)),
    );
    try {
      const config = await api("share/status", { signal });
      status.textContent = config.publish
        ? "Cloud sharing ready"
        : "Publishing disabled";
      const update = () => {
        submit.disabled =
          !config.publish ||
          count > config.limit ||
          visibility.value === "private" ||
          parts.length > 50 ||
          parts.some((p) => p.songs.length > 500);
      };
      visibility.onchange = update;
      update();
      if (count > config.limit)
        status.textContent = "Choose up to " + config.limit + " tracks.";
      if (parts.length > 50 || parts.some((p) => p.songs.length > 500))
        status.textContent =
          "Choose up to 50 playlists of up to 500 tracks each.";
    } catch {
      status.textContent = "Cloud unavailable. Local music is still available.";
    }
  }
  async function retry(pending, signal) {
    if (Date.now() - pending.time > 47 * 3600000)
      throw Error(
        "Retry window expired. Check for an existing link before publishing again.",
      );
    const result = await api("share/" + pending.payload.kind, {
      method: "POST",
      body: pending.payload,
      token: pending.token,
      key: pending.key,
      signal,
    });
    if (!validId(result.id) || result.state !== "active")
      throw Error("Publication not confirmed");
    const { payload, key, ...record } = pending;
    await write(
      [
        [store, pending.id],
        [store, { ...record, ...result, rev: uid() }],
      ],
      [
        [store, pending.id, pending.rev],
        [store, result.id, undefined],
      ],
    );
  }
  async function mine() {
    const body = screen(
        "My Shares",
        txt(
          "Local changes never update a link automatically. Deleting a local playlist leaves its snapshot online.",
        ),
      ),
      signal = controller.signal;
    const records = await all(store);
    const input = field("Private management backup", "", "file");
    input.accept = ".pbmanagement";
    input.onchange = safe(async () => {
      if (
        input.files[0] &&
        confirm("Verify these management keys with this site's sharing server?")
      ) {
        const result = await restoreKeys(input.files[0]);
        await mine();
        notice(result);
      }
    });
    const verified = [];
    body.append(
      row(
        btn("Export management backup", () =>
          verified.length ? backup(verified) : notice("No verified shares yet"),
        ),
        el("label", "Restore management backup ", input),
      ),
    );
    if (!records.length)
      body.append(
        txt("No shares on this device. Open a playlist or folder to share it."),
      );
    for (let record of records) {
      if (signal.aborted) return;
      const box = node("article", "stack", txt("Checking share…"));
      body.append(box);
      if (record.state === "pending") {
        box.replaceChildren(
          heading(record.payload.name),
          txt("Unconfirmed request. Retry to recover the original link."),
          btn("Retry publication", async () => {
            await retry(record, signal);
            await mine();
          }),
          btn("Forget request", async () => {
            if (
              confirm(
                "A snapshot may exist. Forgetting this key can permanently lose control. Continue?",
              )
            ) {
              await write(
                [[store, record.id]],
                [[store, record.id, record.rev]],
              );
              await mine();
            }
          }),
        );
        continue;
      }
      let meta;
      try {
        if (record.next) {
          try {
            meta = await verify({ ...record, token: record.next });
            record.token = record.next;
          } catch (e) {
            if (e.status !== 403) throw e;
          }
        }
        meta = meta || (await verify(record));
        if (meta.id !== record.id) throw Error("Invalid response");
        record = {
          ...record,
          meta,
          revision: meta.revision,
          state: meta.state,
          next: null,
        };
        await keep(record);
      } catch (e) {
        box.replaceChildren(
          heading(record.meta?.name || "Shared collection"),
          txt(e.message),
        );
        continue;
      }
      const active = meta.state === "active";
      const mutate = async (action) => {
        if (
          !confirm(
            action === "rotate-token"
              ? "Rotate key? Old backups will stop working."
              : action === "revoke"
                ? "Revoke this link and remove all shared music?"
                : "Permanently delete the cloud snapshot?",
          )
        )
          return;
        const next = action === "rotate-token" ? secret() : null;
        if (next) {
          record.next = next;
          await keep(record);
        }
        const result = await api(
          "share/" + record.id + (action ? "/" + action : ""),
          {
            method: action ? "POST" : "DELETE",
            token: record.token,
            revision: record.revision,
            next,
          },
        );
        if (!action)
          await write([[store, record.id]], [[store, record.id, record.rev]]);
        else
          await keep({
            ...record,
            ...result,
            token: next || record.token,
            next: null,
          });
        await mine();
      };
      box.replaceChildren(
        heading(meta.name || "Revoked share"),
        txt(meta.state + " · Revision " + meta.revision),
      );
      if (active) {
        verified.push(record);
        const local = record.source ? await sources(record.source) : null;
        const changed = local && local.stamp !== record.stamp;
        box.append(
          txt(
            meta.kind +
              " · " +
              meta.visibility +
              " · Published " +
              new Date(meta.createdAt).toLocaleDateString() +
              " · Updated " +
              new Date(meta.updatedAt).toLocaleDateString(),
          ),
          txt(
            meta.opens +
              " opens · " +
              meta.imports +
              " imports · " +
              meta.shares +
              " share actions (raw counts)",
          ),
          txt(
            !local
              ? "No local source on this device."
              : changed
                ? "Your local collection has changed since it was published."
                : "Local snapshot matches.",
          ),
          shareLinks(meta),
        );
        if (local && !local.missing)
          box.append(
            btn("Update from local", () => publish(meta.kind, [], [], record)),
          );
        box.append(
          row(
            btn("Edit public details", () =>
              publish(meta.kind, [], [], record, true),
            ),
            btn("Rotate key", () => mutate("rotate-token")),
            btn("Revoke sharing", () => mutate("revoke")),
          ),
        );
        if (changed)
          box.append(
            btn("Keep existing shared version", () =>
              notice("Online version kept unchanged"),
            ),
          );
      }
      box.append(btn("Delete shared content", () => mutate("")));
    }
  }
  return { publish, mine };
}
export async function remoteParts(
  meta,
  signal,
  selected = null,
  progress = () => {},
) {
  const parts = [];
  for (let i = 0; i < meta.playlistCount; i++) {
    if (selected && !selected.has(String(i))) continue;
    progress(i + 1);
    const { name, cover, songs, revision } = await api(
      "share/" + meta.id + "/playlist/" + i + "?revision=" + meta.revision,
      { signal },
    );
    if (revision !== meta.revision || !Array.isArray(songs))
      throw Error("Share changed. Reload the page.");
    parts.push({ name, cover, songs });
  }
  return parts;
}
