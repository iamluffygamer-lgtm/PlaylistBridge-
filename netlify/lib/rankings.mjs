import { taxonomy } from "../../classification.js";
import { norm } from "../../identity.js";
import { day, enabled, setting } from "./intelligence.mjs";
import {
  model,
  scores,
  evidence,
  pages,
  baseline,
  control,
} from "./aggregate.mjs";

const fences = (db) =>
  Array.from({ length: 4 }, (_, i) => db.doc("intelligenceMetrics/fence-" + i));
const stamp = (docs) => docs.map((s) => s.data()?.revision || 0).join(".");
const versions = (docs) =>
  docs.map((s) => s.updateTime?.valueOf() || "").join(",");
const totals = () => ({ total: 0, labels: {} });
function merge(total, partial) {
  total.total += partial.total;
  for (const [k, l] of Object.entries(partial.labels)) {
    const v = (total.labels[k] ??= { weighted: 0, recent: 0, count: 0 });
    for (const f of Object.keys(v)) v[f] += l[f];
  }
}
function offer(list, row, limit, property = "score") {
  const matches = list.filter((r) => norm(r.artist) === norm(row.artist));
  if (matches.length >= 2) {
    const last = matches.at(-1);
    if (last[property] >= row[property]) return;
    list.splice(list.indexOf(last), 1);
  }
  list.push(row);
  list.sort((a, b) => b[property] - a[property] || a.id.localeCompare(b.id));
  if (list.length > limit) list.pop();
}
export async function publishRankings(db) {
  if (!enabled("PROCESS") || !enabled("WORKER") || !enabled("RANK"))
    throw Error("Rankings disabled");
  const now = Date.now(),
    params = model(),
    limit = setting("TOP", 80, 100);
  const refs = [
    db.doc(control),
    ...fences(db),
    ...Array.from({ length: 8 }, (_, i) => db.doc(baseline(i))),
  ];
  const initial = await db.getAll(...refs);
  if (
    initial[0].data()?.rebuilding ||
    !(await db.collection("aggregationJobs").limit(1).get()).empty
  )
    throw Error("Finish pending jobs first");
  const earliest = (
    await db.collection("contributions").orderBy("deadline").limit(1).get()
  ).docs[0]?.data()?.deadline;
  const global = totals();
  for (const base of initial.slice(5))
    merge(global, evidence(base.data()?.days || {}, now, params));
  const groups = new Map(
    [...taxonomy.map((c) => c.id), "popular", "recent", "new"].map((id) => [
      id,
      [],
    ]),
  );
  let associations = 0,
    low = 0,
    covered = 0;
  for await (const docs of pages(db.collection("songCategoryStats"), 100)) {
    const stats = docs
      .map((d) => {
        const rows = scores(
          evidence(d.data().days, now, params),
          global,
          params,
        );
        associations += rows.length;
        low += rows.filter((x) => !x.eligible).length;
        return {
          id: d.id,
          rows: rows
            .filter((x) => x.eligible)
            .sort((a, b) => b.score - a.score),
        };
      })
      .filter((x) => x.rows.length);
    if (!stats.length) continue;
    const songs = await db.getAll(...stats.map((x) => db.doc("songs/" + x.id)));
    for (const [i, d] of songs.entries()) {
      const s = d.data();
      if (!s || s.status === "conflict" || s.blocked) continue;
      covered++;
      const info = {
        id: d.id,
        title: s.title,
        artist: s.artist,
        version: s.version,
        language:
          s.status === "verified" && s.languageVerified ? s.language : null,
        first: s.first,
        last: s.last,
      };
      const rows = stats[i].rows.map(
        ({ id, count, confidence, strength, score, recent }) => ({
          ...info,
          category: id,
          count,
          confidence,
          strength,
          score,
          recent,
        }),
      );
      for (const row of rows) offer(groups.get(row.category), row, limit);
      offer(groups.get("popular"), rows[0], limit, "count");
      offer(groups.get("new"), rows[0], limit, "first");
      offer(groups.get("recent"), rows[0], limit, "last");
    }
  }
  const meta = {
    generated: now,
    validUntil: Math.min(earliest ?? Infinity, now + day),
    model: params,
    fence: stamp(initial.slice(1, 5)),
    epoch: initial[0].data()?.epoch || 0,
  };
  await db.runTransaction(async (t) => {
    if (versions(await t.getAll(...refs)) !== versions(initial))
      throw Error("Evidence changed. Retry.");
    for (const [category, rows] of groups)
      t.set(db.doc("moodRankings/" + category), { ...meta, rows });
    const trends = taxonomy
      .map(({ id }) => {
        const label = global.labels[id];
        const recent = label?.recent || 0,
          older = (label?.count || 0) - recent;
        return { id, recent, older };
      })
      .filter((x) => x.recent >= params.minimum)
      .sort((a, b) => b.recent - a.recent);
    t.set(db.doc("intelligenceMetrics/coverage"), {
      ...meta,
      associations,
      low,
      covered,
      trends,
    });
  });
  return { associations, low, covered };
}
export async function query(db, op, q) {
  const validKeys = [
    "category",
    "artist",
    "language",
    "confidence",
    "cursor",
    "sort",
    "limit",
  ];
  if (
    Object.keys(q).some((k) => !validKeys.includes(k) && k !== "route") ||
    !["songs", "mood", "context", "activity"].includes(op)
  )
    return [400, "INVALID"];
  const cat = taxonomy.find((c) => c.id === q.category);
  if ((q.category && !cat) || (op !== "songs" && cat?.dimension !== op))
    return [400, "INVALID_CATEGORY"];
  const limit = Number(q.limit || 20),
    start = Number(q.cursor || 0),
    confidence = Number(q.confidence || 0);
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 25 ||
    !Number.isInteger(start) ||
    start < 0 ||
    start > 100 ||
    !Number.isFinite(confidence) ||
    confidence < 0 ||
    confidence > 1 ||
    q.artist?.length > 120 ||
    (q.language && !/^[a-z]{2,3}$/.test(q.language)) ||
    (q.sort && !["popular", "recent", "new", "confidence"].includes(q.sort))
  )
    return [400, "INVALID_FILTER"];
  const group =
    cat?.id || (["recent", "new"].includes(q.sort) ? q.sort : "popular");
  const [rank, lock, ...current] = await db.runTransaction(
    (t) =>
      t.getAll(db.doc("moodRankings/" + group), db.doc(control), ...fences(db)),
    { readOnly: true },
  );
  const data = rank.data();
  if (
    !data ||
    data.validUntil <= Date.now() ||
    lock.data()?.rebuilding ||
    (lock.data()?.epoch || 0) !== data.epoch ||
    stamp(current) !== data.fence
  )
    return [200, { rows: [], cursor: null, stale: true }];
  const filtered = data.rows.filter(
    (r) =>
      r.confidence >= confidence &&
      (!q.language || r.language === q.language) &&
      (!q.artist || norm(r.artist) === norm(q.artist)),
  );
  if (q.sort)
    filtered.sort((a, b) => {
      const prop = {
        confidence: "confidence",
        popular: "count",
        new: "first",
        recent: "last",
      }[q.sort];
      return b[prop] - a[prop];
    });
  return [
    200,
    {
      rows: filtered.slice(start, start + limit),
      cursor: filtered.length > start + limit ? String(start + limit) : null,
      generated: data.generated,
      model: data.model.version,
      stale: false,
    },
  ];
}
