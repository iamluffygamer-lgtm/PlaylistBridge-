import assert from "node:assert/strict";
import {
  refreshGraph,
  graphRead,
  inspectGraph,
} from "../netlify/lib/graph.mjs";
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
      headers: {
        "x-nf-client-connection-ip": "graph-api-test",
        origin: cfg.origin,
        "content-type": "application/json",
      },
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
  const unused = key();
  const abandoned = (
    await call("contribute", payload([700, 701, 702]), unused)
  )[1];
  assert.equal((await call("withdraw", { id: abandoned.id }, unused))[0], 200);
  const token = key(),
    data = payload([500, 501, 502, 602]);
  const [, receipt] = await call("contribute", data, token);
  for (const n of [503, 504])
    assert.equal(
      (await call("contribute", payload([500, 501, n, n + 100])))[0],
      201,
    );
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
  const queryStart = performance.now();
  const result = await read("graph/similar", { id: a, category: "sad" });
  console.log("Graph similar ms", performance.now() - queryStart);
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
  const journeyStart = performance.now();
  assert.deepEqual(
    (await read("graph/journey", { ids: [a, b] }, true))[1].path,
    [a, b],
  );
  console.log("Graph journey ms", performance.now() - journeyStart);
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
  assert.equal(
    (await call("contribute", payload([500, 501, 505, 605])))[0],
    201,
  );
  await drain(db);
  await refreshGraph(db);
  process.env.PB_GRAPH_DIAGNOSTICS = "true";
  assert.equal((await inspectGraph(db, true)).validated, true);
  assert.equal((await read("graph/journey", { ids: [a, a] }, true))[0], 400);
  assert.equal(
    (await read("graph/similar", { id: a, gems: "1" }))[1].rows.length,
    0,
  );
  const budget = db.doc(
    "cloudBudget/graph-reads-" +
      Math.floor(Date.now() / 86400000) +
      "-" +
      parseInt(a[0], 16),
  );
  await budget.set({ reads: 12500 });
  assert.equal((await read("graph/similar", { id: a }))[0], 429);
  await budget.delete();
  const cap = db.doc("cloudBudget/graph-" + Math.floor(Date.now() / 86400000));
  const before = (await cap.get()).data();
  await cap.set({ attempts: 24 });
  await assert.rejects(refreshGraph(db), /budget exceeded/);
  await cap.set(before);
  for (let i = 0; i < 46; i++) await read("graph/status", {});
  assert.equal((await read("graph/status", {}))[0], 429);
}
