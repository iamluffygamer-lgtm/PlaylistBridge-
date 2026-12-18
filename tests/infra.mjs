import assert from "node:assert/strict";
import { transport, delayFor, coordinate } from "../session-transport.js";
import { packView, unpackView, page, patchView } from "../session-wire.js";
import { boundedCache } from "../netlify/lib/warm-cache.mjs";
import { reserveRoom } from "../netlify/lib/session-budget.mjs";
const song = {
  id: 1,
  title: "One",
  artist: "A",
  recordingVersion: "",
  isrc: "",
  by: 1,
  pending: false,
  votes: 0,
  voted: false,
};
const base = {
  rev: 1,
  me: 1,
  expires: 123,
  poll: 90,
  order: "Votes",
  cue: { rev: 0 },
  queue: [song, { ...song, id: 2 }],
  played: [],
};
const change = {
  delta: "vote",
  rev: 2,
  expires: 123,
  me: 1,
  votes: 1,
  voted: true,
  item: 2,
};
assert.equal(patchView(base, change).queue[0].id, 2);
for (const edit of [{ me: 2 }, { rev: 4 }, { item: 3 }, { expires: 100 }])
  assert.equal(patchView(base, { ...change, ...edit }), null);
const many = {
  ...base,
  played: Array.from({ length: 120 }, (_, i) => ({ ...song, id: i + 10 })),
};
const pages = [];
const restored = await unpackView(packView(many), async (rev, start) => {
  pages.push(start);
  return { rev, ...page(many.played, start) };
});
assert.deepEqual(pages, [25, 50, 75, 100]);
assert.deepEqual(restored.played, many.played);
await assert.rejects(unpackView(packView(many), async () => ({ rev: 8 })));
const append = packView({ ...many, rev: 2 }, 120);
assert.equal(append.played.rows.length, 0);
assert.deepEqual((await unpackView(append, null, many)).played, many.played);
await assert.rejects(unpackView(append, null, { ...many, me: 2 }));
const options = {
  id: "room",
  op: "state",
  token: "private",
  body: { rev: 1 },
  key: crypto.randomUUID(),
  signal: new AbortController().signal,
  base,
};
let calls = 0;
const read = transport({}, async (url, init) => {
  calls++;
  assert.equal(init.cache, "no-store");
  assert(!url.includes("private"));
  return Response.json({ data: { unchanged: true, expires: 123, rev: 1 } });
});
await Promise.all([
  read(options),
  read(options),
  read({ ...options, id: "other" }),
  read({ ...options, token: "other" }),
]);
assert.equal(calls, 3);
let fallback = 0;
const gap = transport({}, async (_, init) => {
  fallback++;
  return Response.json({
    data: init.headers["X-Session-Wire"]
      ? { ...change, rev: 3 }
      : { ...base, rev: 3 },
  });
});
assert.equal((await gap(options)).rev, 3);
assert.equal(fallback, 2);
let writes = 0;
await assert.rejects(
  transport({}, async () => {
    writes++;
    throw Error("offline");
  })({ ...options, op: "vote" }),
);
assert.equal(writes, 1);
const context = { state: base, idle: 0, failures: 0 };
assert.equal(delayFor(context), 90000);
assert.equal(delayFor({ ...context, idle: 3 }), 180000);
assert.equal(delayFor({ ...context, failures: 5 }), 720000);
for (const patch of [
  { hidden: true },
  { inactive: true },
  { idle: 6 },
  { state: { ...base, closed: true } },
  { state: { ...base, paused: true } },
  { state: { ...base, poll: 0 } },
])
  assert.equal(delayFor({ ...context, ...patch }), 0);
assert.equal(
  await coordinate(
    "a",
    () => 1,
    () => 0,
    { request: (_, opts, fn) => fn(null) },
  ),
  0,
);
assert.equal(
  await coordinate(
    "a",
    () => 1,
    () => 0,
    null,
  ),
  1,
);
let loaded = 0;
const cache = boundedCache(1, 1000),
  load = () => ++loaded;
assert.deepEqual(
  await Promise.all([cache("r1", load), cache("r1", load)]),
  [1, 1],
);
assert.equal(await cache("r2", load), 2);
assert.equal(await cache("r1", load), 3);
await assert.rejects(
  cache("fail", () => {
    throw Error("failed");
  }),
);
assert.equal(await cache("fail", load), 4);
const budget = {
  operations: 800,
  joins: 32,
  poll: 90,
  daily: 4,
  readBudget: 22000,
  writeBudget: 10000,
  slowAt: 80,
};
const admit = (previous) =>
  reserveRoom(
    previous,
    { minutes: 120, capacity: 8 },
    budget,
    0,
    52428800,
    assert,
  );
let day;
for (let i = 0; i < 4; i++) day = admit(day);
assert(day.slow);
assert.throws(() => admit(day));
budget.writeBudget = 1;
assert.throws(() => admit());
console.log(
  "PASS paged wire, revision fallback, isolation, coalescing, manual/idle/offline, cache and admission",
);
