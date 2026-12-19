import assert from "node:assert/strict";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { handler } from "../netlify/functions/cloud.mjs";
import { configuration, database } from "../netlify/lib/environment.mjs";
import share from "../netlify/functions/share.js";
const cfg = configuration();
assert(cfg.local);
for (const patch of [
  { PB_ENV: "production" },
  { PB_PROJECT: "playlistbridge-142f6" },
  { FIRESTORE_EMULATOR_HOST: "" },
  { PB_CLOUD: "false" },
  { CONTEXT: "production" },
])
  assert.throws(() => configuration({ ...process.env, ...patch }));
const db = database(cfg);
const fresh = () => randomBytes(32).toString("base64url");
let token = fresh();
let ip = "127.0.0.1";
async function call(
  method,
  path,
  body = {},
  status = 200,
  headers = {},
  queryStringParameters = {},
) {
  const response = await handler({
    path: "/api/" + path,
    httpMethod: method,
    body: method === "GET" ? "" : JSON.stringify(body),
    headers: {
      "x-nf-client-connection-ip": ip,
      origin: cfg.origin,
      authorization: "Bearer " + token,
      "content-type": "application/json",
      "idempotency-key": randomUUID(),
      "if-match": "1",
      ...headers,
    },
    queryStringParameters,
  });
  const { data, error } = JSON.parse(response.body);
  assert.equal(response.statusCode, status, method + " " + path + " " + error);
  assert(!response.body.includes(token));
  return data;
}
const p = { name: "First", songs: ["A", "B"] };
const input = {
  name: '<img src=x onerror="bad">',
  visibility: "unlisted",
  kind: "folder",
  playlists: Array(11).fill(p),
};
await db
  .doc("playlists/oldLink")
  .set({ songs: ["Synthetic"], platform: "spotify" });
assert.deepEqual((await call("GET", "share/legacy/oldLink")).songs, [
  "Synthetic",
]);
const headers = { "idempotency-key": randomUUID() };
const { id } = await call("POST", "share/folder", input, 201, headers);
assert.equal((await call("POST", "share/folder", input, 201, headers)).id, id);
await call("POST", "share/folder", { ...input, name: "Replay" }, 409, headers);
const path = "share/" + id;
const html = async () =>
  share.handler({
    path: "/f/" + id,
    headers: { "x-nf-client-connection-ip": ip },
  });
const response = await html();
assert(
  response.body.includes("&lt;img") &&
    !response.body.includes("<img") &&
    response.headers["X-Robots-Tag"].includes("noindex"),
);
assert.equal((await call("GET", path)).uniqueCount, 2);
assert.equal((await call("GET", path + "/playlists")).cursor, "10");
assert.equal(
  (await call("GET", path + "/playlists", {}, 200, {}, { cursor: "10" })).rows
    .length,
  1,
);
assert.deepEqual((await call("GET", path + "/playlist/0")).songs, p.songs);
assert(
  !(await call("GET", "community/collections")).rows.some((r) => r.id === id),
);
await call("PATCH", path, input, 401, { authorization: "" });
await call("PATCH", path, input, 403, { authorization: "Bearer " + fresh() });
await call("DELETE", path, {}, 403, { authorization: "Bearer " + fresh() });
await call("PATCH", path, input, 403, { origin: "https://unrelated.invalid" });
for (const bad of [
  { cover: "javascript:alert(1)" },
  { history: [] },
  { playlists: Array(51).fill(p) },
  JSON.parse('{"__proto__":1}'),
])
  await call("PATCH", path, { ...input, ...bad }, 400);
await call("PATCH", path, { name: "x".repeat(540001) }, 413);
assert.equal(
  (
    await call("PATCH", path, {
      ...input,
      visibility: "public",
      playlists: [p],
    })
  ).revision,
  2,
);
assert(
  (await call("GET", "community/collections")).rows.some((r) => r.id === id),
);
assert.equal((await html()).headers["X-Robots-Tag"], "noindex, nofollow");
await call("PATCH", path, input, 409);
await call("GET", path + "/playlist/1", {}, 404);
const conditional = async (etag) =>
  handler({
    path: "/api/" + path + "/playlist/0",
    httpMethod: "GET",
    headers: { "if-none-match": etag },
    queryStringParameters: { revision: "2" },
  });
const etag = (await conditional("")).headers.ETag;
assert(etag);
assert.deepEqual(JSON.parse((await conditional("")).body).data.songs, p.songs);
assert.equal((await conditional(etag)).statusCode, 304);
const next = fresh();
await call("POST", path + "/rotate-token", {}, 200, {
  "if-match": "2",
  "x-next-digest": createHash("sha256").update(next).digest("hex"),
});
await call("POST", path + "/verify", {}, 403);
token = next;
await call("POST", path + "/verify");
const once = { "idempotency-key": randomUUID() };
for (let i = 0; i < 2; i++)
  await call("POST", path + "/engagement", { event: "opens" }, 200, once);
assert.equal((await call("GET", path)).opens, 1);
await call("POST", path + "/report", { reason: "spam" });
await call("POST", path + "/revoke", {}, 200, { "if-match": "2" });
await call("GET", path, {}, 410);
assert.equal((await conditional(etag)).statusCode, 410);
assert.equal((await conditional("")).statusCode, 410);
assert(!(await html()).body.includes("&lt;img"));
assert.equal(
  (await db.collection("sharedCollections/" + id + "/parts").get()).size,
  0,
);
await call("DELETE", path, {}, 200, { "if-match": "3" });
await call("GET", path, {}, 410);
for (const kind of ["collection", "playlist"])
  await call("POST", "share/" + kind, { ...input, kind, playlists: [p] }, 201);
const large = {
  ...input,
  playlists: Array.from({ length: 50 }, (_, i) => ({
    name: "List " + i,
    songs: Array.from({ length: 50 }, (_, j) => "Synthetic " + i + "-" + j),
  })),
};
const start = performance.now();
const created = await call("POST", "share/folder", large, 201);
const published = performance.now();
const overview = await call("GET", "share/" + created.id);
assert.equal(overview.trackCount, 2500);
assert(!overview.items && !overview.playlists);
const read = performance.now();
const small = await call("GET", "share/" + created.id + "/playlist/49");
assert.equal(small.songs.length, 50);
console.log(
  "Emulator 2500 tracks in 50 parts, ms [publish, metadata, one part]",
  [published - start, read - published, performance.now() - read].map(
    (x) => +x.toFixed(1),
  ),
);
await call("GET", "share/s_" + "a".repeat(32), {}, 404);
await call("GET", "share/playlist", {}, 405);
const before = (await db.collection("sharedCollections").get()).size;
process.env.PB_BUDGET_BYTES = "1";
await call("POST", "share/folder", input, 507);
assert.equal((await db.collection("sharedCollections").get()).size, before);
process.env.PB_PUBLISH = "false";
await call("POST", "share/folder", input, 503);
process.env.PB_PUBLISH = "true";
ip = "127.0.0.2";
for (let i = 0; i < 10; i++) await call("POST", "share/folder", {}, 400);
await call("POST", "share/folder", {}, 429);
console.log(
  "PASS Admin emulator publication, visibility, HTML, pagination, authorization, revocation, deletion, budgets and rate limits",
);
await db.terminate();
