import assert from "node:assert/strict";
import { randomUUID as uuid, randomBytes } from "node:crypto";
import { handler } from "../netlify/lib/cloud.mjs";
import { database, configuration } from "../netlify/lib/environment.mjs";
import { cleanupSessions } from "../netlify/lib/sessions.mjs";
const cfg = configuration();
assert(cfg.local);
const db = database(cfg);
const run = db.runTransaction.bind(db);
let reads = 0,
  writes = 0;
db.runTransaction = (fn, options) =>
  run((tx) => {
    const get = tx.get.bind(tx),
      set = tx.set.bind(tx);
    tx.get = (...args) => {
      reads++;
      return get(...args);
    };
    tx.set = (...args) => {
      writes++;
      return set(...args);
    };
    return fn(tx);
  }, options);
const secret = () => randomBytes(32).toString("base64url");
const host = secret(),
  invite = secret(),
  a = secret(),
  b = secret(),
  fresh = secret();
let id = uuid(),
  rev = 0;
async function call(
  op,
  auth = host,
  body = {},
  status = 200,
  next,
  key = uuid(),
  version = rev,
) {
  const out = await handler({
    path: "/api/sessions/" + id + "/" + op,
    httpMethod: "POST",
    body: JSON.stringify(body),
    headers: {
      origin: cfg.origin,
      "content-type": "application/json",
      authorization: "Bearer " + auth,
      "idempotency-key": key,
      "if-match": String(version),
      "x-session-next": next,
      "x-nf-client-connection-ip": "session-tests",
    },
  });
  assert.equal(out.statusCode, status, op + " " + out.body.slice(0, 100));
  const d = JSON.parse(out.body).data;
  if (d?.rev) rev = Math.max(rev, d.rev);
  assert(!out.body.includes(host) && !out.body.includes(invite));
  return d;
}
const settings = { permission: "Open", order: "Rotation", voting: true };
const initial = {
  ...settings,
  name: "Room",
  mode: "Listening",
  nick: "",
  capacity: 3,
  minutes: 120,
  tracks: [],
};
const setup = uuid(),
  join = uuid();
await call("create", host, initial, 200, invite, setup);
assert.deepEqual([reads, writes], [4, 4]);
console.log("create", reads, writes);
reads = writes = 0;
assert((await call("state", host, { rev })).unchanged);
assert.deepEqual([reads, writes], [2, 1]);
console.log("poll", reads, writes);
await call("create", host, initial, 200, invite, setup);
await call("preview", invite);
await call("state", invite, {}, 403);
await call("state", secret(), {}, 403);
await call("join", invite, { nick: "A" }, 200, a, join);
await call("join", invite, { nick: "A" }, 200, a, join);
await call("join", invite, { nick: "B" }, 200, b);
await call("join", invite, { nick: "" }, 409, secret());
await call("close", a, {}, 403);
await call("kick", a, { member: 1 }, 403);
await call("add", invite, { tracks: [] }, 403);
const song = (title) => ({ title, artist: "Artist" });
const add = (token, title, status = 200, key) =>
  call("add", token, { tracks: [song(title)] }, status, undefined, key);
const op = uuid();
reads = writes = 0;
await add(a, "One", 200, op);
assert.deepEqual([reads, writes], [2, 2]);
console.log("mutation", reads, writes);
await add(a, "One", 200, op);
await add(a, "Two", 409, op);
await add(a, "one", 409);
await add(a, "<bad>", 400);
await call(
  "add",
  a,
  { tracks: [{ ...song("Test"), url: "https://example.com" }] },
  400,
);
await Promise.all([add(a, "Two"), add(b, "Three")]);
let r = await call("state", a);
assert.deepEqual(
  r.queue.map((x) => x.by),
  [2, 3, 2],
);
await call("clear", host, { confirm: true }, 409, undefined, uuid(), 1);
const vote = (token, on = true) => call("vote", token, { item: 1, on });
await Promise.all([vote(a), vote(b)]);
assert.equal((await vote(a)).queue[0].votes, 2);
assert.equal((await vote(b, false)).queue[0].votes, 1);
await call("next", host, { item: 1 });
await call("vote", a, { item: 1, on: true }, 409);
await call("skip");
await call("settings", host, {
  ...settings,
  order: "Host",
  permission: "Approval",
  locked: false,
  paused: false,
});
r = await add(a, "One (Live)");
assert(r.queue.at(-1).pending);
await call("approve", host, { item: 4 });
await call("move", host, { item: 4, to: 0 });
await call("remove", b, { item: 4 }, 403);
await call("rotate", host, {}, 200, fresh);
await call("preview", invite, {}, 403);
await call("preview", fresh);
await call("kick", host, { member: 2 });
await call("state", a, {}, 403);
await call("leave", b);
await call("state", b, {}, 403);
const ref = db.doc("temporarySessions/" + id);
assert(!(await ref.get()).get("room").includes(host));
await call("close", host, {}, 409);
await call("state");
await call("close");
await add(host, "After", 410);
assert((await call("state")).closed);
const data = JSON.parse((await ref.get()).get("room"));
data.expires = 1;
await ref.update({ room: JSON.stringify(data), expiresAt: new Date(1) });
await call("state", host, {}, 410);
assert.equal(await cleanupSessions(db), 1);
await call("state", host, {}, 404);
process.env.PB_SESSIONS_STOP = "true";
await call("state", host, {}, 503);
delete process.env.PB_SESSIONS_STOP;
console.log("PASS Sessions core");
id = uuid();
rev = 0;
await call("create", host, { ...initial, mode: "Battle" }, 200, invite);
await call("join", invite, { nick: "a" }, 200, a);
const entry = { tracks: ["X", "Y", "Z"].map(song) };
await call("submit", a, { tracks: [song("X")] }, 400);
const one = (await call("submit", host, entry)).entries[0].id;
const two = (await call("submit", a, entry)).entries[1].id;
await call("submit", a, entry, 409);
await call("ballot", a, { entry: one }, 403);
await call("advance");
await call("ballot", a, { entry: two }, 403);
await call("ballot", a, { entry: one });
await call("ballot", a, { entry: one }, 403);
await call("ballot", host, { entry: two });
assert.equal((await call("advance")).entries[0].id, one);
console.log("PASS Battle rounds, validation, votes and ties");
process.env.PB_SESSION_CREATES = "10";
process.env.PB_SESSION_REQUESTS = "250";
id = uuid();
rev = 0;
await call("create", host, { ...initial, minutes: 9999 }, 400, invite);
process.env.PB_SESSION_DAILY = "1";
await call("create", host, initial, 507, invite);
delete process.env.PB_SESSION_DAILY;
const hundred = Array.from({ length: 100 }, (_, i) => song("Sample " + i));
await call(
  "create",
  host,
  { ...initial, mode: "Collaborative", tracks: hundred },
  200,
  invite,
);
await add(host, "Over limit", 409);
const full = await call("state");
assert.equal(full.queue.length, 100);
console.log(
  "100 songs state bytes",
  Buffer.byteLength(JSON.stringify(full)),
  "stored room bytes",
  Buffer.byteLength(
    (await db.doc("temporarySessions/" + id).get()).get("room"),
  ),
);
await call("clear", host, { confirm: false }, 400);
await call("clear", host, { confirm: true });
await call("settings", host, {
  ...settings,
  order: "Votes",
  locked: false,
  paused: false,
});
await add(host, "A");
await add(host, "B");
assert.equal(
  (await call("vote", host, { item: 102, on: true })).queue[0].title,
  "B",
);
assert.equal(
  (await call("vote", host, { item: 101, on: true })).queue[0].title,
  "A",
);
await call("next", host, { item: 101 });
assert.equal(
  (await call("cue", host, { position: 50, playing: false })).cue.position,
  50,
);
process.env.PB_SESSION_MUTATIONS = "1";
await add(host, "Rate", 429);
delete process.env.PB_SESSION_MUTATIONS;
delete process.env.PB_SESSIONS;
await call("state", host, {}, 503);
console.log(
  "PASS caps, distributed budget, cue, disabled default and vote ordering",
);
