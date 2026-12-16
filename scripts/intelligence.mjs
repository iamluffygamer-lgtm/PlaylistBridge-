import { refreshGraph, inspectGraph } from "../netlify/lib/graph.mjs";
import { configuration, database } from "../netlify/lib/environment.mjs";
import { enabled, day } from "../netlify/lib/intelligence.mjs";
import { drain, rebuild } from "../netlify/lib/aggregate.mjs";
import { publishRankings } from "../netlify/lib/rankings.mjs";
const db = database(configuration());
async function diagnostics() {
  if (!enabled("DIAGNOSTICS")) throw Error("Diagnostics disabled");
  const out = {};
  for (const name of [
    "songs",
    "artists",
    "contributions",
    "aggregationJobs",
    "dataQualityIssues",
  ]) {
    const c = db.collection(name);
    out[name] = (await c.count().get()).data().count;
  }
  for (const [key, col, field, value] of [
    ["unresolved", "songs", "status", "provisional"],
    ["pending", "aggregationJobs", "state", "pending"],
    ["failed", "aggregationJobs", "state", "failed"],
    ["withdrawn", "contributionReceipts", "state", "withdrawn"],
    ["eligible", "contributions", "state", "active"],
  ]) {
    out[key] = (
      await db.collection(col).where(field, "==", value).count().get()
    ).data().count;
  }
  out.coverage =
    (await db.doc("intelligenceMetrics/coverage").get()).data() || null;
  for (let i = 0; i < 8; i++) {
    const [reject, budget] = await db.getAll(
      db.doc("intelligenceMetrics/rejections-" + i),
      db.doc("cloudBudget/intel-" + Math.floor(Date.now() / day) + "-" + i),
    );
    for (const k of ["invalid", "duplicate", "count", "bytes"])
      out[k] = (out[k] || 0) + (reject.data()?.[k] || budget.data()?.[k] || 0);
  }
  return out;
}
try {
  const action = process.argv[2];
  const operations = {
    graph: () => refreshGraph(db),
    "graph-retry": () => refreshGraph(db),
    "graph-rebuild": () => refreshGraph(db, true),
    "graph-status": () => inspectGraph(db),
    "graph-validate": () => inspectGraph(db, true),
    "graph-cost": () => inspectGraph(db),
    drain: () => drain(db),
    retry: () => drain(db, 30, true),
    rebuild: () => rebuild(db),
    rank: () => publishRankings(db),
    diagnostics,
  };
  if (!Object.hasOwn(operations, action))
    throw Error("Use " + Object.keys(operations).join(", "));
  console.log(JSON.stringify(await operations[action]()));
} finally {
  await db.terminate();
}
