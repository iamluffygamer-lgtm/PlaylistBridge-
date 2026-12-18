import { transport, coordinate, delayFor } from "./session-transport.js";
import { el, button, secret, validToken, link } from "./sharing-client.js";
import { openDB, all, get, write, uid } from "./storage.js";
import { key, track, unique, rank, profile } from "./music.js";
import { pack, saveFile } from "./portable.js";
import { card, png } from "./aura.js";
import { follower } from "./session-player.js";
const $ = (id) => document.getElementById(id),
  lobby = $("lobby"),
  room = $("room"),
  notice = $("notice");
const row = (...kids) => {
  const n = el("div", ...kids);
  n.className = "line";
  return n;
};
const btn = (s, fn) => button(s, fn, notice),
  txt = (s) => el("p", s),
  head = (s) => el("h2", s);
const field = (label, value = "", type = "text") => {
  const n = el("input");
  n.type = type;
  n.placeholder = label;
  n.setAttribute("aria-label", label);
  if (type === "checkbox") n.checked = value;
  else n.value = value;
  n.maxLength = 120;
  return n;
};
const select = (label, options, value) => {
  const n = el("select");
  n.setAttribute("aria-label", label);
  for (const o of options) n.add(new Option(o, o));
  if (value) n.value = value;
  return n;
};
const label = (s, n) => el("label", n, " " + s);
const show = (t) =>
  t.title +
  " — " +
  t.artist +
  (t.recordingVersion ? " · " + t.recordingVersion : "");
const project = ({ title, artist, recordingVersion, isrc }) => ({
  title,
  artist,
  ...(recordingVersion && { recordingVersion }),
  ...(isrc && { isrc }),
});
const validRoom = (id) =>
  typeof id === "string" &&
  /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/.test(id);
const prefix = "session-v1-";
const messages = {
  SESSIONS_OFF:
    "Sessions are disabled. Only an explicitly enabled local emulator can host rooms.",
  ACCESS_DENIED: "Invalid invitation or access removed.",
  ROOM_UNKNOWN: "Room unavailable or expired.",
  EXPIRED: "Room expired.",
  CLOSED: "Room ended.",
  JOIN_CLOSED: "Joining is closed.",
  ROOM_FULL: "Room full.",
  DUPLICATE: "Already submitted. Check the version.",
  REFRESH_REQUIRED: "Room changed. Refresh before trying again.",
  QUEUE_FULL: "Queue or submission limit reached.",
  ROOM_BUDGET: "Room budget reached.",
  SLOW_DOWN: "Slow down. Try again next minute.",
  RATE_LIMIT: "Request limit reached. Please wait.",
  INVALID: "Check names, lengths, credits and room limits.",
};
let current,
  state,
  timer,
  expiry,
  busy = false,
  epoch = 0,
  controller = new AbortController(),
  failures = 0,
  idle = 0,
  offset = 0,
  stale = false;
const connection = txt(""),
  playerStatus = txt(""),
  cueText = txt(""),
  controls = el("div"),
  content = el("div"),
  composer = el("div");
playerStatus.role = "status";
const player = follower((s) => (playerStatus.textContent = s));
let lists = [],
  seed = [],
  draft = [],
  selected = new Set();
const send = transport(messages);
let lastActivity = Date.now();
for (const name of ["pointerdown", "keydown", "touchstart"])
  addEventListener(
    name,
    () => {
      lastActivity = Date.now();
    },
    { passive: true },
  );
async function request(
  id,
  op,
  token,
  body = {},
  next,
  key = uid(),
  rev = state?.rev,
) {
  if (busy) throw Error("Request in progress. Try again shortly.");
  if (!navigator.onLine) throw Error("Offline. No changes confirmed.");
  const generation = epoch;
  busy = true;
  try {
    const data = await send({
      id,
      op,
      token,
      body,
      next,
      key,
      rev,
      signal: controller.signal,
      base: state,
    });
    if (generation !== epoch) throw Error("Cancelled");
    if (data.rev && state && data.rev < state.rev) throw Error("Old revision");
    offset = data.now - Date.now();
    return data;
  } catch (e) {
    if (e.status) throw e;
    throw Error("Connection interrupted. Refresh to check what was accepted.");
  } finally {
    if (generation === epoch) busy = false;
  }
}
async function keep(record) {
  const saved = { ...record, rev: uid() };
  await write([["settings", saved]], [["settings", record.id, record.rev]]);
  return saved;
}
function stop() {
  epoch++;
  controller.abort();
  controller = new AbortController();
  busy = false;
  clearTimeout(timer);
  clearTimeout(expiry);
  player.leave();
  playerStatus.textContent = "";
  cueText.textContent = "";
  state = null;
  current = null;
  selected.clear();
  draft = [];
  room.replaceChildren();
  failures = idle = 0;
}
function schedule() {
  clearTimeout(timer);
  if (
    !state ||
    state.closed ||
    document.hidden ||
    !current ||
    Date.now() + offset >= state.expires
  )
    return;
  const inactive = () => Date.now() - lastActivity >= 600000;
  const manual = () => {
    if (!connection.textContent.includes("manual refresh"))
      connection.textContent += " · manual refresh";
  };
  const delay = delayFor({
    state,
    idle,
    failures,
    hidden: document.hidden,
    inactive: inactive(),
  });
  if (!delay) return manual();
  const generation = epoch;
  timer = setTimeout(() => {
    if (inactive()) return manual();
    if (document.hidden || generation !== epoch || !current) return;
    coordinate(
      current.room,
      () => generation === epoch && !document.hidden && refresh(true),
      () => {
        if (generation === epoch) {
          connection.textContent =
            "Another tab is checking · manual refresh available";
          schedule();
        }
      },
    ).catch(() => {
      if (generation === epoch) manual();
    });
  }, delay);
}
function errorState(e) {
  if (!current) return;
  stale = true;
  failures++;
  connection.textContent = "Stale · " + e.message;
  if ([403, 404, 410].includes(e.status)) {
    clearTimeout(timer);
    current = null;
    content.replaceChildren();
    composer.replaceChildren();
    controls.replaceChildren();
    player.leave();
  } else schedule();
}
async function refresh(automatic = false) {
  if (!automatic) {
    idle = 0;
    lastActivity = Date.now();
  }
  if (!current || busy) return;
  if (state && Date.now() + offset >= state.expires) {
    errorState(Object.assign(Error("Room expired."), { status: 410 }));
    return;
  }
  const generation = epoch;
  try {
    const data = await request(
      current.room,
      "state",
      current.token,
      state ? { rev: state.rev } : {},
    );
    if (generation === epoch) await accept(data);
  } catch (e) {
    if (generation === epoch) errorState(e);
  }
}
async function accept(data) {
  if (data.left) {
    await write([["settings", current.id]]);
    return home();
  }
  if (!data.unchanged) {
    const previous = state;
    state = data;
    idle = 0;
    if (current.pending || current.expires !== data.expires) {
      const invite =
        current.pending && current.pending.key === data.rotation
          ? current.pending.invite
          : current.invite;
      current = await keep({
        ...current,
        invite,
        pending: null,
        expires: data.expires,
      });
    }
    if (!previous || previous.permission !== state.permission) compose();
    if (previous?.cue.rev !== state.cue.rev && player.following)
      playerStatus.textContent =
        "Host cue changed. Review the version and resynchronize manually.";
    draw();
  } else {
    state.poll = data.poll;
    idle++;
  }
  failures = 0;
  stale = false;
  connection.textContent =
    (state.closed
      ? "Closed · recap available"
      : state.paused
        ? "Room paused"
        : "Connected") +
    " · Revision " +
    state.rev +
    " · Expires " +
    new Date(state.expires).toLocaleTimeString();
  clearTimeout(expiry);
  expiry = setTimeout(
    () => {
      stop();
      room.append(head("Room expired"), btn("Back to Sessions", home));
    },
    Math.max(0, state.expires - Date.now() - offset),
  );
  schedule();
}
async function mutate(op, body = {}, next, key = uid()) {
  if (busy) throw Error("Wait for the current request.");
  if (!current || !state || stale || Date.now() + offset >= state.expires)
    throw Error("Refresh before making changes.");
  const generation = epoch;
  try {
    await accept(
      await request(current.room, op, current.token, body, next, key),
    );
  } catch (e) {
    if (generation === epoch) {
      if (
        e.status === 409 ||
        e.status === 403 ||
        e.status === 410 ||
        op === "rotate"
      )
        await refresh();
      else if (!e.status || e.status >= 500) errorState(e);
    }
    throw e;
  }
}
function enter(record) {
  stop();
  current = record;
  lastActivity = Date.now();
  lobby.replaceChildren();
  controls.replaceChildren();
  content.replaceChildren();
  composer.replaceChildren();
  connection.textContent = "Connecting…";
  room.replaceChildren(
    row(btn("Back to Sessions", home), btn("Refresh room", refresh)),
    connection,
    controls,
    composer,
    playerStatus,
    content,
  );
}
function configuration(initial = {}) {
  const permission = select(
    "Queue permission",
    ["Open", "Approval", "Host"],
    initial.permission,
  );
  const order = select(
    "Queue ordering",
    ["Host", "Votes", "Rotation"],
    initial.order,
  );
  const voting = field("Allow votes", initial.voting ?? true, "checkbox");
  return {
    order,
    controls: row(
      label("Submissions", permission),
      label("Ordering", order),
      label("Allow votes", voting),
    ),
    read: () => ({
      permission: permission.value,
      order: order.value,
      voting: voting.checked,
    }),
  };
}
function chooser(initial, change) {
  const box = el("div"),
    preview = el("div"),
    title = field("Song title"),
    artist = field("Artist credit"),
    version = field("Version (optional)");
  const picker = select("Local playlist", [
    "Choose local playlist",
    ...lists.map((l, i) => String(i + 1) + " · " + l.title),
  ]);
  const selected = [...initial];
  const render = () => {
    preview.replaceChildren(
      ...selected.map((t, i) =>
        row(
          show(t),
          btn("Remove selection " + (i + 1), () => {
            selected.splice(i, 1);
            render();
          }),
        ),
      ),
    );
    change(selected.map(project));
  };
  const append = (ts) => {
    if (selected.length + ts.length > 100)
      throw Error("Choose up to 100 tracks.");
    selected.push(...ts);
    render();
  };
  const songs = el("div");
  picker.onchange = () => {
    const ts = lists[picker.selectedIndex - 1]?.tracks || [];
    songs.replaceChildren();
    if (ts.length) {
      const choose = select("Local track", ts.map(show));
      songs.append(
        row(
          choose,
          btn("Select song", () => append([ts[choose.selectedIndex]])),
          btn("Select playlist", () => append(ts)),
        ),
      );
    }
  };
  box.append(
    row(picker),
    songs,
    row(
      title,
      artist,
      version,
      btn("Select typed song", () => {
        if (!title.value.trim() || !artist.value.trim())
          throw Error("Enter a title and credit.");
        append([
          {
            title: title.value.trim(),
            artist: artist.value.trim(),
            recordingVersion: version.value.trim(),
          },
        ]);
        title.value = artist.value = version.value = "";
      }),
    ),
    preview,
  );
  render();
  return box;
}
async function createForm() {
  const name = field("Room name or battle theme"),
    nick = field("Optional nickname"),
    mode = select("Room mode", [
      "Listening",
      "Collaborative",
      "Voting",
      "Battle",
    ]),
    capacity = field("Seats", "8", "number"),
    minutes = field("Minutes", "120", "number"),
    cfg = configuration();
  let tracks = [];
  const selection = chooser(seed, (ts) => (tracks = ts));
  mode.onchange = () => {
    cfg.order.value = mode.value === "Voting" ? "Votes" : "Host";
    selection.hidden = mode.value === "Battle";
  };
  lobby.replaceChildren(
    btn("Cancel", home),
    head("Create room"),
    row(name, nick, mode),
    row(label("Seats including host", capacity), label("Minutes", minutes)),
    cfg.controls,
    txt(
      "Open accepts contributions directly. Approval holds suggestions for the host. Rotation alternates contributors. Battle uses the room name as its theme and three songs per entry.",
    ),
    selection,
    txt(
      "Only the listed tracks and room details will be submitted. Check titles and credits first.",
    ),
    btn("Start room", async () => {
      const id = uid(),
        token = secret(),
        invite = secret();
      const body = {
        ...cfg.read(),
        name: name.value,
        nick: nick.value,
        mode: mode.value,
        capacity: +capacity.value,
        minutes: +minutes.value,
        tracks: mode.value === "Battle" ? [] : tracks,
      };
      const rec = await keep({
        id: prefix + id,
        room: id,
        token,
        invite,
        expires: Date.now() + 43200000,
      });
      try {
        const data = await request(id, "create", token, body, invite);
        enter(rec);
        seed = [];
        await accept(data);
      } catch (e) {
        if (e.status && e.status < 500) await write([["settings", rec.id]]);
        else await home();
        throw e;
      }
    }),
  );
}
async function invitation(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw Error("Invalid room link.");
  }
  const [tag, id, invite, extra] = url.hash.slice(1).split(".");
  if (
    url.origin !== location.origin ||
    url.pathname !== "/sessions.html" ||
    url.search ||
    tag !== "room1" ||
    !validRoom(id) ||
    !validToken(invite) ||
    extra !== undefined
  )
    throw Error("Invalid room link.");
  const preview = await request(id, "preview", invite);
  const existing = await get("settings", prefix + id);
  const nick = field("Optional nickname");
  lobby.replaceChildren(
    head(preview.name),
    txt(
      preview.mode + " · " + (preview.full ? "Room full" : "Seats available"),
    ),
    txt(
      "Joining shares a temporary label. It does not share your library or listening activity.",
    ),
    btn("Cancel", home),
  );
  if (existing)
    lobby.append(
      btn("Reconnect", () => {
        enter(existing);
        return refresh();
      }),
    );
  if (existing)
    lobby.append(
      btn("Forget local key", async () => {
        if (confirm("Lose this device’s room access?")) {
          await write([["settings", existing.id]]);
          await invitation(value);
        }
      }),
    );
  if (!preview.full && !existing)
    lobby.append(
      row(
        nick,
        btn("Join room", async () => {
          const rec = await keep({
            id: prefix + id,
            room: id,
            token: secret(),
            expires: preview.expires,
          });
          try {
            const data = await request(
              id,
              "join",
              invite,
              { nick: nick.value },
              rec.token,
            );
            enter(rec);
            await accept(data);
          } catch (e) {
            if (e.status && e.status < 500) await write([["settings", rec.id]]);
            else await home();
            throw e;
          }
        }),
      ),
    );
}
async function home() {
  stop();
  const input = field("Paste room invitation");
  input.maxLength = 500;
  lists = await all("playlists");
  lobby.replaceChildren(
    row(
      btn("Create room", createForm),
      input,
      btn("Preview invitation", () => invitation(input.value)),
    ),
  );
  if (seed.length)
    lobby.append(
      txt(seed.length + " selected songs ready for preview. No uploads yet."),
    );
  for (const rec of await all("settings")) {
    if (
      rec.id !== prefix + rec.room ||
      !validRoom(rec.room) ||
      !validToken(rec.token)
    )
      continue;
    if (rec.expires <= Date.now() + offset) {
      await write([["settings", rec.id]]);
      continue;
    }
    lobby.append(
      row(
        btn(
          "Reconnect " +
            (rec.invite ? "as host" : "as participant") +
            " · " +
            rec.room.slice(0, 6),
          () => {
            enter(rec);
            return refresh();
          },
        ),
        btn("Forget access", async () => {
          if (
            confirm(
              "Lose this device’s room access? Host keys cannot be recovered.",
            )
          ) {
            await write([["settings", rec.id]]);
            await home();
          }
        }),
      ),
    );
  }
}
const host = () => state.me === 1;
function compose() {
  composer.replaceChildren();
  if (state.closed) return;
  const battle = state.mode === "Battle";
  const pick = chooser([], (ts) => (draft = ts));
  composer.append(
    head(battle ? "Your three-song entry" : "Contribute songs"),
    pick,
    btn(
      battle
        ? "Submit entry"
        : !host() && state.permission === "Approval"
          ? "Suggest songs"
          : "Add songs",
      async () => {
        if (battle ? draft.length !== 3 : !draft.length || draft.length > 5)
          throw Error(
            battle
              ? "Choose exactly three songs."
              : "Choose one to five songs.",
          );
        await mutate(battle ? "submit" : "add", { tracks: draft });
        compose();
      },
    ),
  );
}
function invitations() {
  const url =
    location.origin +
    "/sessions.html#room1." +
    current.room +
    "." +
    current.invite;
  const art = el("div");
  const copy = async () => {
    await navigator.clipboard.writeText(url);
    notice.textContent = "Invitation copied.";
  };
  return el(
    "div",
    row(
      btn("Copy invitation", copy),
      navigator.share &&
        btn("Share invitation", () => navigator.share({ url })),
      btn("Copy for WhatsApp", async () => {
        await copy();
        notice.textContent =
          "Paste the copied link into your chosen WhatsApp chat.";
      }),
      link("Open WhatsApp", "https://web.whatsapp.com/"),
      btn("QR code", async () => {
        const { default: qr } = await import("./qr.mjs");
        const code = qr(0, "M");
        code.addData(url);
        code.make();
        const canvas = el("canvas"),
          n = code.getModuleCount();
        canvas.width = canvas.height = (n + 8) * 6;
        const c = canvas.getContext("2d");
        c.fillStyle = "white";
        c.fillRect(0, 0, canvas.width, canvas.height);
        c.fillStyle = "black";
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++)
            if (code.isDark(y, x)) c.fillRect((x + 4) * 6, (y + 4) * 6, 6, 6);
        canvas.setAttribute("aria-label", "Invitation QR code");
        art.replaceChildren(canvas);
      }),
      btn("Rotate invitation", async () => {
        if (!confirm("Invalidate the previous invitation?")) return;
        const pending = { invite: secret(), key: uid() };
        current = await keep({ ...current, pending });
        await mutate("rotate", {}, pending.invite, pending.key);
      }),
    ),
    art,
  );
}
function management() {
  const cfg = configuration(state),
    locked = field("Disable joins", state.locked, "checkbox"),
    paused = field("Pause activity", state.paused, "checkbox");
  return el(
    "details",
    el("summary", "Host controls"),
    cfg.controls,
    row(
      label("Disable joins", locked),
      label("Pause activity", paused),
      btn("Apply settings", () =>
        mutate("settings", {
          ...cfg.read(),
          locked: locked.checked,
          paused: paused.checked,
        }),
      ),
      state.mode !== "Battle" &&
        btn(
          "Clear queue",
          () =>
            confirm("Remove all upcoming songs and suggestions?") &&
            mutate("clear", { confirm: true }),
        ),
      btn(
        "End room",
        () =>
          confirm(
            "Finalize this room? Members can read the recap until expiry.",
          ) && mutate("close"),
      ),
    ),
  );
}
function draw() {
  const r = state,
    admin = host(),
    active = !r.closed,
    battle = r.mode === "Battle";
  const person = (id) =>
    r.members.find((m) => m.id === id)?.nick || "Former member";
  controls.replaceChildren(
    head(r.name),
    txt(
      r.mode +
        " · " +
        r.members.length +
        "/" +
        r.capacity +
        " seats · " +
        r.order +
        " ordering · " +
        r.permission +
        " submissions",
    ),
  );
  if (active && admin) controls.append(invitations(), management());
  if (active && !admin)
    controls.append(btn("Leave room", () => mutate("leave")));
  controls.append(
    row(
      ...r.members.map((m) =>
        row(
          m.nick + (m.id === 1 ? " · Host" : " · #" + m.id),
          admin &&
            m.id !== 1 &&
            active &&
            btn("Remove member " + m.id, () =>
              mutate("kick", { member: m.id }),
            ),
        ),
      ),
    ),
  );
  composer.hidden =
    !active ||
    (!admin && (r.paused || (!battle && r.permission === "Host"))) ||
    (battle && (r.phase !== "Submission" || r.entries.some((e) => e.mine)));
  content.replaceChildren();
  if (battle) {
    content.append(
      head(r.closed ? "Battle results" : r.phase),
      txt(
        "One ballot per seat. No self votes. Most votes wins, then earliest submission. Removing an entry during voting resets the round.",
      ),
    );
    for (const [i, e] of r.entries.entries()) {
      content.append(
        el(
          "h3",
          "Entry " +
            (i + 1) +
            (e.mine ? " · yours" : "") +
            (e.votes !== undefined ? " · " + e.votes + " votes" : ""),
        ),
        ...e.tracks.map((t) => txt(show(t))),
      );
      if (
        active &&
        r.phase === "Voting" &&
        !e.mine &&
        r.voting &&
        !r.entries.some((x) => x.voted)
      )
        content.append(
          btn("Vote entry " + (i + 1), () => mutate("ballot", { entry: e.id })),
        );
      if (active && admin && r.phase !== "Results")
        content.append(
          btn("Remove entry " + (i + 1), () =>
            mutate("disqualify", { entry: e.id }),
          ),
        );
    }
    if (active && admin && r.phase !== "Results" && r.entries.length >= 2)
      content.append(
        btn(r.phase === "Submission" ? "Start voting" : "Reveal results", () =>
          mutate("advance"),
        ),
      );
  } else {
    content.append(
      head("Current selection"),
      txt(r.current ? show(r.current) : "No selection yet"),
    );
    if (r.current && active) {
      const position = field(
        "Position in seconds",
        String(r.cue.position),
        "number",
      );
      const time = () =>
        Math.floor(
          r.cue.position +
            (r.cue.playing
              ? Math.max(0, Date.now() + offset - r.cue.time) / 1000
              : 0),
        );
      cueText.textContent =
        (r.cue.playing ? "Play" : "Pause") +
        " cue · about " +
        time() +
        "s at refresh";
      content.append(
        cueText,
        txt(
          "Host cues are approximate. Confirm each track in a visible player tab. Check the recording version. If it differs, pause and choose another version.",
        ),
        row(
          btn("Join listening", () => player.play(r.current, 0)),
          btn(player.following ? "Following host" : "Follow host", () =>
            player.follow(),
          ),
          btn("Pause locally", () => player.pause()),
          btn("Leave following", () => player.leave()),
          btn("Resync manually", () => player.play(r.current, time())),
        ),
      );
      if (admin)
        content.append(
          row(
            position,
            ...[true, false].map((playing) =>
              btn(playing ? "Send play cue" : "Send pause cue", () =>
                mutate("cue", { playing, position: +position.value }),
              ),
            ),
            btn("Skip current", () => mutate("skip")),
          ),
        );
    }
    content.append(head("Upcoming queue"));
    for (const [i, t] of r.queue.entries()) {
      const action = (label, op, body = {}) =>
        btn(label, () => mutate(op, { item: t.id, ...body }));
      content.append(
        row(
          (t.pending ? "Suggestion" : String(i + 1)) +
            " · " +
            show(t) +
            " · " +
            person(t.by) +
            " · " +
            t.votes +
            " votes",
          active &&
            !t.pending &&
            r.voting &&
            action(t.voted ? "Undo vote" : "Vote", "vote", { on: !t.voted }),
          active && admin && t.pending && action("Approve", "approve"),
          active && admin && !t.pending && action("Play next", "next"),
          active &&
            admin &&
            !t.pending &&
            r.order === "Host" &&
            i > 0 &&
            action("Move up", "move", { to: i - 1 }),
          active &&
            (admin || t.by === r.me) &&
            action(t.pending ? "Reject" : "Remove", "remove"),
        ),
      );
    }
    if (r.played.length)
      content.append(
        head("Recently selected"),
        ...r.played
          .slice(-10)
          .reverse()
          .map((t) => txt(show(t))),
      );
  }
  recap(r);
}
function recap(r) {
  const allTracks = unique(
    r.mode === "Battle"
      ? r.entries.flatMap((e) => e.tracks)
      : [
          ...r.played,
          ...(r.current ? [r.current] : []),
          ...r.queue.filter((t) => !t.pending),
        ],
  );
  const mine =
    r.mode === "Battle"
      ? r.entries.filter((e) => e.mine).flatMap((e) => e.tracks)
      : allTracks.filter((t) => t.by === r.me);
  const top = allTracks
    .filter((t) => t.votes)
    .sort((a, b) => b.votes - a.votes || a.id - b.id)
    .slice(0, 3);
  const facts = [
    r.added + " accepted submissions (tracks)",
    r.played.length + Number(!!r.current) + " selected to play",
    r.joined + " temporary memberships",
  ];
  content.append(
    head(r.closed ? "Session recap" : "Collection preview"),
    txt(facts.join(" · ")),
    txt(
      "Selections do not prove playback. Saved copies are independent. Use Share playlist in My Library for explicit cloud sharing.",
    ),
    txt(
      "Your retained contributions · " + (mine.map(show).join(", ") || "none"),
    ),
    txt(
      "Most voted retained songs · " +
        (top.map((t) => show(t) + " (" + t.votes + ")").join(", ") || "none"),
    ),
  );
  const subset = () => allTracks.filter((t) => selected.has(key(t)));
  const title = field("Playlist name", r.name);
  const playlist = (ts) => ({
    id: uid(),
    rev: uid(),
    title: title.value.trim() || r.name,
    description: "",
    folderId: null,
    cover: "Auto",
    created: Date.now(),
    time: Date.now(),
    tracks: ts.map((t) => track(project(t))),
  });
  const save = async (ts) => {
    if (!ts.length) throw Error("Choose songs first.");
    await write([["playlists", playlist(ts)]]);
    notice.textContent = "Independent playlist saved locally.";
  };
  if (allTracks.length) {
    const related = el("div");
    const explore = btn("Explore related music", async () => {
      const { starters } = await import("./mood-starters.js");
      const prefs = (await get("settings", "prefs")) || {};
      const picks = rank(
        starters().map((x) => x.t),
        profile(allTracks, [], [], [], { off: true }),
        allTracks,
        prefs,
      ).slice(0, 8);
      related.replaceChildren(
        txt("Local editorial suggestions based on submitted credits."),
        ...picks.map(({ t }) =>
          row(
            show(t),
            btn("Save discovery", () => save([t])),
          ),
        ),
      );
      if (!picks.length)
        related.append(txt("No related editorial tracks available."));
    });
    content.append(explore, related);
    const box = el("details", el("summary", "Choose tracks and discoveries"));
    for (const t of allTracks) {
      const cb = field(show(t), selected.has(key(t)), "checkbox");
      cb.onchange = () =>
        cb.checked ? selected.add(key(t)) : selected.delete(key(t));
      box.append(
        row(
          label(show(t), cb),
          btn("Like", async () => {
            await write([
              ["likedTracks", { ...track(project(t)), id: key(t) }],
            ]);
            notice.textContent = "Liked locally.";
          }),
        ),
      );
    }
    content.append(
      box,
      row(
        title,
        btn("Save playlist", () => save(allTracks)),
        btn("Save selection", () => save(subset())),
        btn("Export playlist", () =>
          saveFile(
            pack([playlist(allTracks)], [], [], {}, true),
            "session.pbplaylist",
          ),
        ),
        btn("Reuse in new room", async () => {
          seed = (subset().length ? subset() : allTracks).map(project);
          await home();
          await createForm();
        }),
        link("Explore saved music", "/#library"),
      ),
    );
  }
  content.append(
    btn("Download recap card", async () => {
      const file = await png(
        card({
          size: "Square",
          type: "Session recap",
          period: r.mode,
          stats: facts,
        }),
      );
      const a = el("a");
      a.download = "session-recap.png";
      a.href = URL.createObjectURL(file);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }),
  );
}
addEventListener("offline", () =>
  errorState(Error("Offline. No changes confirmed.")),
);
addEventListener("online", () => {
  if (!document.hidden) refresh();
});
document.addEventListener("visibilitychange", () => {
  clearTimeout(timer);
  if (!document.hidden && current && !state?.closed) refresh();
});
addEventListener("pagehide", () => {
  stop();
  player.dispose();
});
addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
async function incoming() {
  const value = location.href;
  history.replaceState(null, "", "/sessions.html");
  try {
    await home();
    await invitation(value);
  } catch (e) {
    notice.textContent = e.message;
  }
}
addEventListener("hashchange", incoming);
let first = location.hash ? location.href : null;
history.replaceState(null, "", "/sessions.html");
try {
  await openDB(() => {});
  const raw = sessionStorage.getItem("pbSessionSeed");
  sessionStorage.removeItem("pbSessionSeed");
  if (raw) seed = JSON.parse(raw).slice(0, 100).map(project);
  await home();
  if (first) await invitation(first);
} catch (e) {
  notice.textContent = e.message;
} finally {
  first = null;
}
