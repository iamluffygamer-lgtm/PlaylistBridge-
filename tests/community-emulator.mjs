import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { configuration, database } from "../netlify/lib/environment.mjs";
import { handler } from "../netlify/lib/cloud.mjs";
import { matches } from "../community.js";
const cfg = configuration();
assert(cfg.local);
const db = database(cfg),
  token = randomBytes(32).toString("base64url");
let reads = 0,
  writes = 0;
const run = db.runTransaction.bind(db);
db.runTransaction = (fn, opts) =>
  run((tx) => {
    for (const name of ["get", "create", "delete", "update", "set"]) {
      const original = tx[name].bind(tx);
      tx[name] = (...args) => {
        if (name === "get") reads++;
        else writes++;
        return original(...args);
      };
    }
    return fn(tx);
  }, opts);
const proto = Object.getPrototypeOf(
    db.collection("sharedCollections").limit(1),
  ),
  get = proto.get;
proto.get = async function (...args) {
  const snap = await get.apply(this, args);
  reads += snap.size;
  return snap;
};
async function call(
  label,
  path,
  method = "GET",
  data = {},
  revision = 1,
  query = {},
  expected = 200,
) {
  reads = writes = 0;
  const body = method === "GET" ? "" : JSON.stringify(data);
  const r = await handler({
    path: "/api/" + path,
    httpMethod: method,
    body,
    queryStringParameters: query,
    headers: {
      origin: cfg.origin,
      "content-type": "application/json",
      "x-nf-client-connection-ip": "community-test",
      "idempotency-key": randomUUID(),
      authorization: "Bearer " + token,
      "if-match": String(revision),
    },
  });
  assert.equal(r.statusCode, expected, r.body);
  console.log(
    label,
    reads,
    writes,
    Buffer.byteLength(body),
    Buffer.byteLength(r.body),
  );
  assert(reads <= 14 && writes <= 7);
  return JSON.parse(r.body).data;
}
const feed = "community/explore";
const sample = {
  kind: "playlist",
  visibility: "public",
  name: "Demo",
  playlists: [{ name: "Demo", songs: ["One", "Two"] }],
  details: {
    version: 1,
    creator: "Ada",
    genre: ["Jazz"],
    mood: [],
    activity: [],
    language: [],
  },
};
const { id } = await call(
  "publish",
  "share/playlist",
  "POST",
  sample,
  1,
  {},
  201,
);
const path = "share/" + id;
const result = await call("explore", feed);
assert.equal(reads, 2);
assert(result.rows.some((m) => m.id === id));
assert(
  result.rows.filter((m) => matches(m, { search: "ada", genre: "Jazz" }))
    .length === 1,
);
const { page } = await import("../netlify/lib/landing.mjs");
reads = writes = 0;
const html = await page(
  { headers: { "x-nf-client-connection-ip": "community-test" } },
  id,
);
assert.equal(html.statusCode, 200);
console.log("detail HTML", reads, writes, 0, Buffer.byteLength(html.body));
await call("client metadata", path);
await call("contents", path + "/playlists");
await call("open tracks", path + "/playlist/0", "GET", {}, 1, {
  revision: "1",
});
await call("related source", path);
await call("related candidates", feed);
await call("update", path, "PATCH", { ...sample, name: "New" });
await call("unlist", path, "PATCH", { ...sample, visibility: "unlisted" }, 2);
assert(!(await call("after unlist", feed)).rows.some((m) => m.id === id));
for (let i = 0; i < 6; i++)
  await call(
    "report",
    path + "/report",
    "POST",
    { reason: "personal" },
    1,
    {},
    i === 5 ? 429 : 200,
  );
await call("revoke", path + "/revoke", "POST", {}, 3);
await call("revoked", path, "GET", {}, 1, {}, 410);
const fixtureRefs = [];
for (let i = 0; i < 15; i++) {
  const id = "s_" + String(i).padStart(32, "0");
  const fixture = db.doc("sharedCollections/" + id);
  fixtureRefs.push(fixture);
  await fixture.create({
    id,
    createdAt: 1,
    state: "active",
    visibility: "public",
    ...(i ? { listed: true } : {}),
  });
}
const a = await call("first", feed),
  b = await call("second", feed, "GET", {}, 1, { cursor: a.cursor });
assert.equal(a.rows.length, 12);
assert.equal(new Set([...a.rows, ...b.rows].map((x) => x.id)).size, 14);
await Promise.all(fixtureRefs.map((ref) => ref.delete()));
console.log(
  "PASS community budgets, reports, unlisting, revocation and pagination",
);
