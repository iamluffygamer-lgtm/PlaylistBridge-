import { runRoom } from "./session-store.mjs";
import { gzipSync } from "node:zlib";
import { packView, page } from "../../session-wire.js";
import { createHash, timingSafeEqual } from "node:crypto";
import { identity } from "../../identity.js";

const sha = (x) => createHash("sha256").update(x).digest("hex");
const equal = (a, b) =>
  typeof a === "string" &&
  a.length === b.length &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
const uuid = (s) =>
  typeof s === "string" && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/.test(s);
const token = (s) => typeof s === "string" && /^[\w-]{43}$/.test(s);
const modes = ["Listening", "Collaborative", "Voting", "Battle"];
const orders = ["Host", "Votes", "Rotation"];
const permissions = ["Open", "Approval", "Host"];
function bound(name, def, max, min = 1) {
  const n = Number(process.env["PB_SESSION_" + name] ?? def);
  if (!Number.isInteger(n) || n < min || n > max) throw Error("Configuration");
  return n;
}
function limits() {
  return {
    joins: bound("JOINS", 32, 64, 8),
    members: bound("MEMBERS", 8, 8, 2),
    size: bound("QUEUE", 100, 100),
    minutes: bound("MINUTES", 240, 720),
    readBudget: bound("READ_BUDGET", 22000, 10000000),
    writeBudget: bound("WRITE_BUDGET", 10000, 10000000),
    slowAt: bound("SLOW_AT", 80, 100),
    poll: bound("POLL", 90, 300, 15),
    operations: bound("OPERATIONS", 800, 1200),
    tracks: bound("TRACKS", 150, 200),
    rate: bound("MUTATIONS", 20, 60),
    adds: bound("ADDS", 8, 30),
    votes: bound("VOTES", 15, 60),
    daily: bound("DAILY", 4, 500),
    requests: bound("REQUESTS", 90, 300),
    creates: bound("CREATES", 3, 10),
  };
}
const credit = (t) =>
  JSON.stringify([
    t.normalizedTitle,
    t.normalizedArtist,
    t.recordingVersion,
    t.isrc,
  ]);
function orderRoom(r) {
  const active = r.queue.filter((t) => !t.pending),
    pending = r.queue.filter((t) => t.pending);
  if (r.order === "Votes")
    active.sort((a, b) => b.voters.length - a.voters.length || a.id - b.id);
  if (r.order === "Rotation") {
    const ids = r.members.map((m) => m.id);
    for (const t of active) if (!ids.includes(t.by)) ids.push(t.by);
    const i = ids.indexOf(r.lastBy) + 1;
    const cycle = ids.slice(i).concat(ids.slice(0, i));
    const sorted = [];
    while (active.length)
      for (const id of cycle) {
        const j = active.findIndex((t) => t.by === id);
        if (j >= 0) sorted.push(...active.splice(j, 1));
      }
    active.push(...sorted);
  }
  r.queue = active.concat(pending);
}
function view(r, me) {
  const {
    name,
    mode,
    order,
    permission,
    voting,
    capacity,
    expires,
    rev,
    closed,
    paused,
    locked,
    queue,
    current,
    played,
    added,
    joined,
    cue,
  } = r;
  const show = ({ voters, ...t }) => ({
    ...t,
    votes: voters.length,
    voted: voters.includes(me),
  });
  const entries = r.entries.map((e) => ({
    id: e.id,
    tracks: e.tracks,
    mine: e.by === me,
    voted: e.voters.includes(me),
    ...(r.phase === "Results" || closed ? { votes: e.voters.length } : {}),
  }));
  if (r.phase === "Results" || closed)
    entries.sort((a, b) => b.votes - a.votes || a.id - b.id);
  return {
    ...(me === 1 ? { rotation: r.rotation || null } : {}),
    phase: r.phase,
    entries,
    name,
    mode,
    order,
    permission,
    voting,
    capacity,
    expires,
    rev,
    closed,
    paused,
    locked,
    added,
    joined,
    cue,
    me,
    members: r.members.map(({ id, nick }) => ({ id, nick })),
    queue: queue.map(show),
    current: current ? show(current) : null,
    played: played.map(show),
  };
}
export async function sessionAPI({
  db,
  cfg,
  ip,
  event,
  path,
  q,
  h,
  throttle,
  reply,
  check,
}) {
  check(
    cfg.local &&
      process.env.PB_SESSIONS === "true" &&
      process.env.PB_SESSIONS_STOP !== "true",
    503,
    "SESSIONS_OFF",
  );
  const l = limits();
  const [, id, op, extra] = path.split("/");
  check(
    uuid(id) &&
      op &&
      extra === undefined &&
      Object.keys(q).every((k) => k === "route") &&
      event.httpMethod === "POST" &&
      !event.isBase64Encoded &&
      h["content-type"]?.split(";")[0] === "application/json",
  );
  check(
    typeof event.body === "string" && Buffer.byteLength(event.body) <= 49152,
    413,
    "TOO_LARGE",
  );
  let b;
  try {
    b = JSON.parse(event.body);
  } catch {
    check(false);
  }
  const shape = (obj, keys) =>
    check(
      obj &&
        Object.getPrototypeOf(obj) === Object.prototype &&
        Object.keys(obj).every((k) => keys.includes(k)),
    );
  const fields = {
    submit: ["tracks"],
    ballot: ["entry"],
    advance: [],
    disqualify: ["entry"],
    create: [
      "name",
      "mode",
      "nick",
      "capacity",
      "minutes",
      "permission",
      "order",
      "voting",
      "tracks",
    ],
    preview: [],
    join: ["nick"],
    state: ["rev"],
    history: ["rev", "start"],
    settings: ["permission", "order", "voting", "locked", "paused"],
    add: ["tracks"],
    vote: ["item", "on"],
    remove: ["item"],
    approve: ["item"],
    move: ["item", "to"],
    next: ["item"],
    skip: [],
    clear: ["confirm"],
    kick: ["member"],
    leave: [],
    close: [],
    rotate: [],
    cue: ["playing", "position"],
  };
  check(Object.hasOwn(fields, op));
  shape(b, fields[op]);
  if (op === "state" && "rev" in b)
    check(Number.isSafeInteger(b.rev) && b.rev > 0);
  const raw = h.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1],
    next = h["x-session-next"],
    key = h["idempotency-key"];
  check(token(raw) && uuid(key), 401, "KEY_REQUIRED");
  if (["create", "join", "rotate"].includes(op))
    check(token(next) && next !== raw);
  else check(next === undefined);
  const digest = (s) => sha(id + "|" + s);
  const auth = digest(raw),
    candidate = next ? digest(next) : "",
    stamp = sha(JSON.stringify([auth, candidate, op, b]));
  const text = (s, n = 60, optional = false) => {
    check(
      typeof s === "string" &&
        s.length <= n &&
        (optional || s.trim()) &&
        !/[\p{C}<>@:/\\]/u.test(s.normalize("NFKC")),
    );
    return s.trim();
  };
  const settings = () =>
    check(
      orders.includes(b.order) &&
        permissions.includes(b.permission) &&
        typeof b.voting === "boolean",
    );
  const deny = (ok) => check(ok, 403, "ACCESS_DENIED");
  const conflict = (ok) => check(ok, 409, "REFRESH_REQUIRED");
  const compact = h["x-session-wire"] === "2";
  const known = Number(h["x-session-played"] ?? 0);
  check(Number.isInteger(known) && known >= 0 && known <= 200);
  await throttle(db, cfg, ip, "session", l.requests, compact && op === "state");
  if (op === "create") await throttle(db, cfg, ip, "session-create", l.creates);
  const read = ["state", "history", "preview"].includes(op);
  let slow = false;
  const result = await runRoom(
    { db, id, read, limits: l, bytes: cfg.budget, check },
    async ({ room: existing, now, admit, save }) => {
      const minute = Math.floor(now / 60000);
      let r = existing;
      if (r) check(now < r.expires, 410, "EXPIRED");
      const create = op === "create";
      if (!r) {
        check(create, 404, "ROOM_UNKNOWN");
        settings();
        check(
          modes.includes(b.mode) &&
            Number.isInteger(b.capacity) &&
            b.capacity >= 2 &&
            b.capacity <= l.members &&
            Number.isInteger(b.minutes) &&
            b.minutes >= 1 &&
            b.minutes <= l.minutes,
        );
        slow = await admit(b);
        check(
          b.mode !== "Battle" || (Array.isArray(b.tracks) && !b.tracks.length),
        );
        r = {
          slow,
          phase: "Submission",
          entries: [],
          name: text(b.name),
          mode: b.mode,
          capacity: b.capacity,
          expires: now + b.minutes * 60000,
          permission: b.permission,
          order: b.order,
          voting: b.voting,
          locked: false,
          paused: false,
          closed: false,
          invite: candidate,
          previousInvites: [],
          members: [
            { id: 1, nick: text(b.nick, 24, true) || "Host", hash: auth },
          ],
          joined: 1,
          removed: [],
          queue: [],
          played: [],
          current: null,
          added: 0,
          cue: { playing: false, position: 0, time: now, rev: 0 },
          ops: {},
          rev: 0,
        };
      }
      slow = !!r.slow;
      const member = r.members.find((m) => equal(m.hash, auth));
      const host = member?.id === 1;
      const old = r.ops[key];
      if (old) {
        conflict(old.stamp === stamp);
        if (old.left) return { left: true };
        deny(r.members.some((m) => m.id === old.me));
        return view(r, old.me);
      }
      if (create) conflict(!existing);
      if (op === "preview" || op === "join") {
        deny(equal(r.invite, auth));
        check(!r.closed && !r.locked && !r.paused, 410, "JOIN_CLOSED");
        if (op === "preview")
          return {
            name: r.name,
            mode: r.mode,
            expires: r.expires,
            full: r.members.length >= r.capacity,
          };
      } else deny(member);
      if (op === "history") {
        conflict(b.rev === r.rev);
        check(
          Number.isInteger(b.start) &&
            b.start >= 0 &&
            b.start < r.played.length,
        );
        return { rev: r.rev, ...page(view(r, member.id).played, b.start) };
      }
      if (op === "state") {
        if (b.rev === r.rev)
          return { unchanged: true, rev: r.rev, expires: r.expires };
        if (compact && b.rev === r.rev - 1 && r.lastChange) {
          const base = { rev: r.rev, expires: r.expires, me: member.id };
          if (r.lastChange === "cue")
            return { ...base, delta: "cue", cue: r.cue };
          const item = r.queue.find((t) => t.id === r.lastChange);
          if (item)
            return {
              ...base,
              delta: "vote",
              item: item.id,
              votes: item.voters.length,
              voted: item.voters.includes(member.id),
            };
        }
        return view(r, member.id);
      }
      check(!r.closed, 410, "CLOSED");
      check(
        r.rev < l.operations || ["leave", "close", "kick"].includes(op),
        429,
        "ROOM_LIMIT",
      );
      const battle = ["submit", "ballot", "advance", "disqualify"].includes(op);
      if (battle) deny(r.mode === "Battle");
      if (r.mode === "Battle")
        deny(
          battle ||
            [
              "create",
              "join",
              "settings",
              "rotate",
              "leave",
              "kick",
              "close",
            ].includes(op),
        );
      if (
        ![
          "submit",
          "ballot",
          "create",
          "join",
          "vote",
          "add",
          "leave",
          "remove",
        ].includes(op)
      )
        deny(host);
      if (!host && op !== "leave") deny(!r.paused);
      let actor = member;
      if (op === "join") {
        check(
          !r.previousInvites.includes(candidate) &&
            !r.removed.includes(candidate) &&
            !r.members.some((m) => equal(m.hash, candidate)),
          403,
          "KEY_REUSED",
        );
        check(
          r.members.length < r.capacity && r.joined < l.joins,
          409,
          "ROOM_FULL",
        );
        actor = {
          id: ++r.joined,
          nick: text(b.nick, 24, true) || "Guest " + r.joined,
          hash: candidate,
        };
        r.members.push(actor);
      }
      const me = actor.id;
      if (actor.minute !== minute)
        Object.assign(actor, { minute, actions: 0, adds: 0, votes: 0 });
      check(
        ++actor.actions <= l.rate || op === "close" || op === "leave",
        429,
        "SLOW_DOWN",
      );
      const item = r.queue.find((t) => t.id === b.item);
      if (["remove", "approve", "move", "vote", "next"].includes(op))
        conflict(item);
      if (
        ![
          "add",
          "vote",
          "join",
          "create",
          "leave",
          "submit",
          "ballot",
        ].includes(op)
      )
        conflict(h["if-match"] === String(r.rev));
      function append(tracks, entry = false) {
        check(
          Array.isArray(tracks) &&
            tracks.length <= (create ? l.size : 5) &&
            (create || tracks.length),
        );
        deny(entry || create || host || r.permission !== "Host");
        check(
          r.added + tracks.length <= l.tracks &&
            r.queue.length + tracks.length <= l.size,
          409,
          "QUEUE_FULL",
        );
        if (!create) {
          actor.adds += tracks.length;
          check(actor.adds <= l.adds, 429, "SLOW_DOWN");
          if (!host)
            check(
              r.queue.filter((t) => t.by === me).length + tracks.length <=
                Math.ceil(l.size / 2),
              409,
              "PERSONAL_LIMIT",
            );
        }
        const submitted = [];
        for (const input of tracks) {
          shape(input, ["title", "artist", "recordingVersion", "isrc"]);
          const song = {
            title: text(input.title, 120),
            artist: text(input.artist, 96),
            recordingVersion: text(input.recordingVersion ?? "", 40, true),
            isrc: input.isrc ?? "",
          };
          check(
            typeof song.isrc === "string" &&
              (!song.isrc || /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(song.isrc)),
          );
          const canonical = identity(song);
          song.recordingVersion = canonical.recordingVersion;
          const k = credit(canonical);
          check(
            !(entry ? submitted : [...r.queue, r.current, ...r.played]).some(
              (t) => t && credit(identity(t)) === k,
            ),
            409,
            "DUPLICATE",
          );
          if (entry) {
            submitted.push(song);
            r.added++;
            continue;
          }
          r.queue.push({
            ...song,
            id: ++r.added,
            by: me,
            pending: !host && r.permission === "Approval",
            voters: [],
          });
        }
        return submitted;
      }
      switch (op) {
        case "submit":
          conflict(
            r.phase === "Submission" &&
              !r.entries.some((e) => e.by === me) &&
              r.entries.length < l.members,
          );
          check(Array.isArray(b.tracks) && b.tracks.length === 3);
          r.entries.push({
            id: r.rev + 1,
            by: me,
            tracks: append(b.tracks, true),
            voters: [],
          });
          break;
        case "advance":
          conflict(r.phase !== "Results" && r.entries.length >= 2);
          r.phase = r.phase === "Submission" ? "Voting" : "Results";
          break;
        case "ballot": {
          const choice = r.entries.find((e) => e.id === b.entry);
          deny(
            r.phase === "Voting" &&
              r.voting &&
              choice &&
              choice.by !== me &&
              !r.entries.some((e) => e.voters.includes(me)),
          );
          choice.voters.push(me);
          break;
        }
        case "disqualify":
          conflict(
            r.phase !== "Results" && r.entries.some((e) => e.id === b.entry),
          );
          r.entries = r.entries.filter((e) => e.id !== b.entry);
          if (r.phase === "Voting") {
            r.phase = "Submission";
            for (const e of r.entries) e.voters = [];
          }
          break;

        case "create":
        case "add":
          append(b.tracks);
          break;
        case "vote":
          check(++actor.votes <= l.votes, 429, "SLOW_DOWN");
          deny(r.voting && !item.pending);
          check(typeof b.on === "boolean");
          item.voters = item.voters.filter((x) => x !== me);
          if (b.on) item.voters.push(me);
          break;
        case "remove":
          deny(host || item.by === me);
          r.queue.splice(r.queue.indexOf(item), 1);
          break;
        case "approve":
          conflict(item.pending);
          item.pending = false;
          break;
        case "move":
          conflict(r.order === "Host" && !item.pending);
          check(Number.isInteger(b.to) && b.to >= 0 && b.to < r.queue.length);
          r.queue.splice(r.queue.indexOf(item), 1);
          r.queue.splice(b.to, 0, item);
          break;
        case "clear":
          check(b.confirm === true);
          r.queue = [];
          break;
        case "settings":
          settings();
          check(typeof b.locked === "boolean" && typeof b.paused === "boolean");
          Object.assign(r, b);
          break;
        case "leave":
        case "kick": {
          const target = op === "leave" ? me : b.member;
          const gone = r.members.find((m) => m.id === target);
          deny(gone && target !== 1);
          if (r.phase !== "Results")
            for (const e of r.entries)
              e.voters = e.voters.filter((v) => v !== target);
          r.removed.push(gone.hash);
          r.members = r.members.filter((m) => m !== gone);
          for (const t of r.queue)
            t.voters = t.voters.filter((v) => v !== target);
          break;
        }
        case "next":
        case "skip":
          conflict(!item?.pending);
          if (r.current) r.played.push(r.current);
          r.current = item || null;
          if (item) r.lastBy = item.by;
          if (item) r.queue.splice(r.queue.indexOf(item), 1);
          r.cue = {
            playing: !!item,
            time: now,
            position: 0,
            rev: r.cue.rev + 1,
          };
          break;
        case "cue":
          check(
            r.current &&
              typeof b.playing === "boolean" &&
              Number.isInteger(b.position) &&
              b.position >= 0 &&
              b.position <= 86400,
          );
          r.cue = {
            playing: b.playing,
            position: b.position,
            time: now,
            rev: r.cue.rev + 1,
          };
          break;
        case "rotate":
          deny(
            !r.previousInvites.includes(candidate) &&
              !r.members.some((m) => m.hash === candidate) &&
              !r.removed.includes(candidate) &&
              candidate !== r.invite,
          );
          r.previousInvites.push(r.invite);
          r.invite = candidate;
          r.rotation = key;
          break;
        case "close":
          r.cue.playing = false;
          r.closed = true;
          r.locked = true;
          r.paused = true;
          break;
      }
      r.lastChange = op === "vote" ? b.item : op === "cue" ? "cue" : null;
      orderRoom(r);
      r.rev++;
      r.ops[key] = { stamp, me, left: op === "leave" };
      save(r);
      return op === "leave" ? { left: true } : view(r, me);
    },
  );
  const poll =
    process.env.PB_SESSION_MANUAL === "true" ? 0 : l.poll * (slow ? 2 : 1);
  const response = reply(200, {
    ...(compact ? packView(result, known) : result),
    poll,
    now: Date.now(),
  });
  if (
    compact &&
    response.body.length > 900 &&
    /(?:^|,)\s*gzip\s*(?:,|$)/i.test(h["accept-encoding"] || "")
  ) {
    response.body = gzipSync(response.body, { level: 3 }).toString("base64");
    response.isBase64Encoded = true;
    response.headers = {
      ...response.headers,
      "Content-Encoding": "gzip",
      Vary: "Accept-Encoding, X-Session-Wire",
    };
  }
  return response;
}

export async function cleanupSessions(db, now = Date.now()) {
  if (!configurationLocal()) throw Error("Local only");
  const rows = await db
    .collection("temporarySessions")
    .where("expiresAt", "<=", new Date(now))
    .limit(50)
    .get();
  const batch = db.batch();
  for (const doc of rows.docs)
    batch.delete(doc.ref, { lastUpdateTime: doc.updateTime });
  if (rows.size) await batch.commit();
  return rows.size;
}
function configurationLocal() {
  return (
    process.env.PB_ENV === "local" &&
    process.env.PB_PROJECT === "demo-playlistbridge" &&
    /^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST)
  );
}
