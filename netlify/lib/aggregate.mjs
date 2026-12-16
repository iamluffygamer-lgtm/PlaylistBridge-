import { FieldValue, FieldPath } from "firebase-admin/firestore";
import { day, enabled, setting, withdraw } from "./intelligence.mjs";
import { taxonomy } from "../../classification.js";
export const control = "intelligenceMetrics/aggregation";
export const model = () => ({
  version: 1,
  prior: setting("PRIOR", 5, 100),
  minimum: setting("MIN", 3, 100, 3),
  recentDays: 7,
  halfLife: 14,
});
function worker() {
  if (!enabled("PROCESS") || !enabled("WORKER"))
    throw Error("Processing disabled");
}
export const shard = (id) => parseInt(id[0], 16) % 8;
export const baseline = (i) => "intelligenceMetrics/base-" + i;
function change(target, row, sign) {
  const date = String(Math.floor(row.time / day));
  const daily = (target[date] ??= { total: 0, labels: {} });
  daily.total += sign;
  if (daily.total < 0) throw Error("Reconciliation required");
  for (const l of row.labels) {
    const bucket = (daily.labels[l.id] ??= { count: 0, points: 0 });
    bucket.count += sign;
    bucket.points += sign * Math.round(100 * l.confidence);
    if (bucket.count < 0 || bucket.points < 0)
      throw Error("Reconciliation required");
    if (!bucket.count) delete daily.labels[l.id];
  }
  if (!daily.total) delete target[date];
}
export function evidence(days, now, params) {
  const result = { total: 0, recent: 0, labels: {} };
  for (const [date, bucket] of Object.entries(days)) {
    const age = Math.max(0, Math.floor(now / day) - Number(date));
    const decay = 2 ** (-age / params.halfLife);
    result.total += bucket.total * decay;
    if (age < params.recentDays) result.recent += bucket.total;
    for (const [id, value] of Object.entries(bucket.labels)) {
      const v = (result.labels[id] ??= { count: 0, weighted: 0, recent: 0 });
      v.count += value.count;
      v.weighted += (value.points / 100) * decay;
      if (age < params.recentDays) v.recent += value.count;
    }
  }
  return result;
}
export function scores(song, global, params) {
  const rows = [];
  for (const { id, dimension } of taxonomy) {
    const label = song.labels[id];
    if (!label) continue;
    const background =
      ((global.labels[id]?.weighted || 0) + 1) / (global.total + 2);
    const posterior =
      (label.weighted + params.prior * background) /
      (song.total + params.prior);
    const strength = Math.max(0, (posterior - background) / (1 - background));
    const confidence = label.weighted / (label.weighted + params.prior);
    rows.push({
      id,
      dimension,
      ...label,
      strength,
      confidence,
      score: strength * confidence * Math.log1p(label.count + label.recent),
      eligible:
        label.count >= params.minimum && confidence >= 0.2 && strength > 0,
    });
  }
  return rows;
}
export async function applyJob(db, id) {
  worker();
  const job = db.doc("aggregationJobs/" + id),
    obs = db.doc("contributions/" + id);
  try {
    return await db.runTransaction(
      async (t) => {
        const [j, o, lock] = await t.getAll(job, obs, db.doc(control));
        if (lock.data()?.rebuilding || j.data()?.state !== "pending")
          return false;
        const row = o.data();
        if (!row || j.data().rev !== row.revision)
          throw Error("Missing checkpoint");
        const old = row.applied;
        const next =
          row.state === "active"
            ? { ids: row.ids, time: row.time, labels: row.labels }
            : null;
        const ids = [...new Set([...(old?.ids || []), ...(next?.ids || [])])];
        const base = db.doc(baseline(shard(id)));
        const [b, ...stats] = await t.getAll(
          base,
          ...ids.map((k) => db.doc("songCategoryStats/" + k)),
        );
        const days = b.data()?.days || {};
        function adjust(record, which, sign) {
          if (!which) return;
          if (!record) for (const _ of which.ids) change(days, which, sign);
          else if (which.ids.includes(record.id))
            change(record.days, which, sign);
        }
        adjust(null, old, -1);
        adjust(null, next, 1);
        t.set(base, { days });
        for (const s of stats) {
          const record = {
            id: s.id,
            days: s.data()?.days || {},
            updated: Date.now(),
            version: 1,
          };
          adjust(record, old, -1);
          adjust(record, next, 1);
          if (Object.keys(record.days).length) t.set(s.ref, record);
          else t.delete(s.ref);
        }
        if (next) t.update(obs, { applied: next, processed: row.revision });
        else t.delete(obs);
        t.delete(job);
        return true;
      },
      { maxAttempts: 5 },
    );
  } catch (err) {
    await db.runTransaction(async (t) => {
      const data = (await t.get(job)).data();
      if (data?.state === "pending")
        t.update(job, {
          attempts: data.attempts + 1,
          state: data.attempts >= 2 ? "failed" : "pending",
        });
    });
    throw err;
  }
}
export async function drain(db, limit = 30, retry = false) {
  worker();
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw Error("Invalid job bound");
  const overdue = await db
    .collection("contributions")
    .where("deadline", "<=", Date.now())
    .limit(limit)
    .get();
  for (const doc of overdue.docs)
    if (doc.data().state === "active") await withdraw(db, doc.id, null, true);
  if (retry) {
    const failed = await db
      .collection("aggregationJobs")
      .where("state", "==", "failed")
      .limit(limit)
      .get();
    for (const d of failed.docs)
      await d.ref.update(
        { attempts: 0, state: "pending" },
        { lastUpdateTime: d.updateTime },
      );
  }
  const jobs = await db
    .collection("aggregationJobs")
    .where("state", "==", "pending")
    .limit(limit)
    .get();
  let processed = 0,
    errors = 0;
  for (const d of jobs.docs) {
    try {
      if (await applyJob(db, d.id)) processed++;
    } catch {
      errors++;
    }
  }
  return { processed, errors };
}
export async function* pages(query, size = 200) {
  let cursor;
  for (;;) {
    const sorted = query.orderBy(FieldPath.documentId());
    const page = await (cursor ? sorted.startAfter(cursor) : sorted)
      .limit(size)
      .get();
    if (!page.size) return;
    yield page.docs;
    cursor = page.docs.at(-1);
    if (page.size < size) return;
  }
}
// Rebuild from durable applied checkpoints, including deltas waiting to be removed.
// While rebuilding, workers and readers fail closed. Rerun after an interrupted batch.
export async function rebuild(db) {
  worker();
  const ref = db.doc(control);
  const epoch = await db.runTransaction(async (t) => {
    const state = (await t.get(ref)).data();
    if (state?.rebuilding && state.until > Date.now())
      throw Error("Maintenance active");
    const epoch = (state?.epoch || 0) + 1;
    t.set(
      ref,
      { epoch, rebuilding: true, until: Date.now() + 900000 },
      { merge: true },
    );
    return epoch;
  });
  const stats = new Map(),
    bases = Array.from({ length: 8 }, () => ({}));
  for await (const docs of pages(db.collection("contributions")))
    for (const doc of docs) {
      const a = doc.data().applied;
      if (!a) continue;
      for (const id of a.ids) {
        if (!stats.has(id)) stats.set(id, {});
        change(stats.get(id), a, 1);
        change(bases[shard(doc.id)], a, 1);
      }
    }
  const ops = bases.map((days, i) => [db.doc(baseline(i)), { days }]);
  for await (const docs of pages(db.collection("songCategoryStats")))
    for (const d of docs) if (!stats.has(d.id)) ops.push([d.ref, null]);
  for (const [id, days] of stats)
    ops.push([
      db.doc("songCategoryStats/" + id),
      { id, days, version: 1, updated: Date.now() },
    ]);
  for (let i = 0; i < ops.length; i += 200)
    await db.runTransaction(async (t) => {
      const current = (await t.get(ref)).data();
      if (current.epoch !== epoch || !current.rebuilding)
        throw Error("Lease expired");
      for (const [r, v] of ops.slice(i, i + 200))
        if (v) t.set(r, v);
        else t.delete(r);
      t.update(ref, { checkpoint: i, until: Date.now() + 900000 });
    });
  await db.runTransaction(async (t) => {
    if ((await t.get(ref)).data().epoch !== epoch) throw Error("Lease expired");
    t.update(ref, { rebuilding: false, changes: FieldValue.increment(1) });
  });
  return stats.size;
}
