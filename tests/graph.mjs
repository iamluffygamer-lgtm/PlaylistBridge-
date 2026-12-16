import assert from "node:assert/strict";
import { refreshGraph, graphRead } from "../netlify/lib/graph.mjs";
import { handler } from "../netlify/functions/cloud.mjs";
export async function testGraph({
  db,
  call,
  payload,
  key,
  drain,
  candidate,
  song,
  cfg,
}) {
  const id = (n) => candidate(song(n)).alias,
    a = id(500),
    b = id(501);
  const read = async (op, q, post = false) => {
    const r = await handler({
      path: "/api/" + op,
      httpMethod: post ? "POST" : "GET",
      headers: { origin: cfg.origin, "content-type": "application/json" },
      queryStringParameters: post ? {} : q,
      body: post ? JSON.stringify(q) : "",
    });
    return [r.statusCode, JSON.parse(r.body).data];
  };
  assert.equal((await read("graph/similar", { id: a }))[0], 503);
  for (const k of [
    "PROCESS",
    "SONGS",
    "ARTISTS",
    "RECOMMEND",
    "JOURNEY",
    "GEMS",
  ])
    process.env["PB_GRAPH_" + k] = "true";
  const token = key(),
    data = payload([500, 501, 502]);
  const [, receipt] = await call("contribute", data, token);
  for (const n of [503, 504])
    assert.equal((await call("contribute", payload([500, 501, n])))[0], 201);
  assert.equal((await call("contribute", data, token))[0], 200);
  await drain(db);
  await assert.rejects(
    refreshGraph(db, false, () => {
      throw Error("interrupt");
    }),
    /interrupt/,
  );
  await refreshGraph(db, false, async () => {
    await assert.rejects(refreshGraph(db), /Busy/);
  });
  assert.equal((await refreshGraph(db)).changed, 0);
  const result = await read("graph/similar", { id: a, category: "sad" });
  assert.equal(result[0], 200);
  assert.equal(result[1].rows[0].id, b);
  assert.equal(result[1].rows[0].count, 3);
  assert.equal(
    (await read("graph/artists", { id: result[1].groups[0].seed.artistId }))[1]
      .rows.length,
    1,
  );
  assert.equal((await read("graph/similar", { id: a, limit: 51 }))[0], 400);
  assert.equal((await read("graph/neighbors", { id: "../songs" }))[0], 400);
  assert.equal(
    (await read("recommendations/extend", { ids: [a] }, true))[1].rows.length,
    1,
  );
  assert.deepEqual(
    (await read("graph/journey", { ids: [a, b] }, true))[1].path,
    [a, b],
  );
  assert.equal((await graphRead(db, [id(900)])).state, "unknown");
  assert.equal((await graphRead(db, [a], { confidence: 0.99 })).rows.length, 0);
  assert.equal(
    (await graphRead(db, [a], { category: "other" })).groups[0].fallback,
    true,
  );
  const start = performance.now();
  await assert.rejects(
    refreshGraph(db, true, async () => {
      for (let i = 0; i < 2; i++)
        await call("withdraw", { id: receipt.id }, token);
    }),
    /inputs changed/,
  );
  assert.equal((await graphRead(db, [a])).state, "stale");
  await drain(db);
  await refreshGraph(db);
  assert.equal((await graphRead(db, [a])).state, "insufficient");
  console.log(
    "PASS graph job recovery, concurrent lease, replay, filters, artist, journey, API, raced withdrawal correction ms",
    performance.now() - start,
  );
  assert.equal((await call("contribute", payload([500, 501, 505])))[0], 201);
  await drain(db);
  await refreshGraph(db);
}
