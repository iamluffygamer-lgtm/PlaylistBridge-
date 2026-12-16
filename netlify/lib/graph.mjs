import { randomUUID } from "node:crypto";
import { digest } from "./catalog.mjs";
import { model, control } from "./aggregate.mjs";
import { enabled, day } from "./intelligence.mjs";
import { build, version } from "./relationships.mjs";
import { taxonomy } from "../../classification.js";
export const flag = (k) => process.env["PB_GRAPH_" + k] === "true";
const refs = (db) =>
  [
    "graphSnapshots/current",
    control,
    ...[0, 1, 2, 3].map((i) => "intelligenceMetrics/fence-" + i),
  ].map((k) => db.doc(k));
const stamp = ([, lock, ...rest]) =>
  [lock.data()?.epoch || 0, ...rest.map((d) => d.data()?.revision || 0)].join(
    ".",
  );
const allowed = () =>
  enabled("PROCESS") && enabled("WORKER") && flag("PROCESS");
const path = (k, h) =>
  (k[0] === "s" ? "songNeighbors/" : "artistNeighbors/") + h;
export async function refreshGraph(db, force = false, hook = () => {}) {
  if (!allowed()) throw Error("Graph processing disabled");
  const top = Number(process.env.PB_GRAPH_TOP || 50);
  if (!Number.isInteger(top) || top < 1 || top > 50)
    throw Error("Invalid top K");
  const [snap, ...other] = refs(db),
    job = db.doc("graphAggregationJobs/current"),
    owner = randomUUID();
  const fence = await db.runTransaction(async (t) => {
    const [j, ...state] = await t.getAll(job, snap, ...other);
    if (j.data()?.until > Date.now() || state[1].data()?.rebuilding)
      throw Error("Busy");
    const budget = db.doc("cloudBudget/graph-" + Math.floor(Date.now() / day));
    const used = (await t.get(budget)).data()?.attempts || 0;
    if (used >= 24) throw Error("Daily graph budget exceeded");
    t.set(budget, { attempts: used + 1 });
    t.set(job, {
      owner,
      until: Date.now() + 300000,
      state: "running",
      checkpoint: 0,
    });
    return stamp(state);
  });
  const guard = async (t) => {
    const [j, ...state] = await t.getAll(job, snap, ...other);
    if (
      !allowed() ||
      j.data()?.owner !== owner ||
      j.data().until < Date.now() ||
      state[1].data()?.rebuilding ||
      stamp(state) !== fence
    )
      throw Error("Graph inputs changed");
  };
  try {
    const now = Date.now(),
      date = Math.floor(now / day) * day;
    const source = await db
      .collection("contributions")
      .where("deadline", ">", now)
      .limit(2001)
      .get();
    if (source.size > 2000) throw Error("Observation budget exceeded");
    const rows = source.docs
      .map((d) => d.data())
      .filter(
        (r) =>
          r.state === "active" &&
          r.schema === 2 &&
          r.notice === 2 &&
          r.processed === r.revision &&
          r.applied,
      );
    const ids = [...new Set(rows.flatMap((r) => r.ids))].sort(),
      songs = new Map();
    if (ids.length > 6000) throw Error("Catalog budget exceeded");
    for (let i = 0; i < ids.length; i += 100)
      for (const d of await db.getAll(
        ...ids.slice(i, i + 100).map((id) => db.doc("songs/" + id)),
      )) {
        const s = d.data();
        if (s && !s.blocked && s.status !== "conflict")
          songs.set(d.id, {
            id: d.id,
            title: s.title,
            artist: s.artist,
            artistId: s.artistId,
            featured: s.featured || [],
            version: s.version,
            language:
              s.status === "verified" && s.languageVerified ? s.language : null,
          });
      }
    const eligible = rows.filter((r) => r.ids.every((id) => songs.has(id))),
      credits = new Map(
        [...songs.values()].map((s) => [
          s.artistId,
          { id: s.artistId, artist: s.artist },
        ]),
      );
    const options = { ...model(), top },
      sg = build(eligible, date, options),
      ag = build(
        eligible.map((r) => ({
          ...r,
          ids: r.ids.map((id) => songs.get(id).artistId),
        })),
        date,
        options,
      );
    const index = {},
      writes = [];
    let bytes = 0;
    for (const [prefix, g, catalog] of [
      ["s", sg, songs],
      ["a", ag, credits],
    ])
      for (const [id, list] of g.lists) {
        const k = prefix + id,
          data = {
            version,
            seed: catalog.get(id),
            rows: list.map((e) => ({ ...e, ...catalog.get(e.id) })),
          };
        const h = digest(data);
        index[k] = h;
        bytes += Buffer.byteLength(JSON.stringify(data));
        writes.push([db.doc(path(k, h)), data]);
      }
    if (bytes > 25000000 || writes.length > 3000)
      throw Error("Snapshot budget exceeded");
    let changed = 0;
    for (let i = 0; i < writes.length; i += 50) {
      const batch = writes.slice(i, i + 50);
      const existing = force
        ? []
        : await db.getAll(...batch.map(([ref]) => ref));
      const delta = batch.filter((_, i) => !existing[i]?.exists);
      await db.runTransaction(async (t) => {
        await guard(t);
        for (const [ref, data] of delta) t.set(ref, data);
        t.update(job, { checkpoint: i + batch.length });
      });
      changed += delta.length;
      await hook(i);
    }
    const stats = {
      songs: sg.lists.size,
      artists: ag.lists.size,
      bytes,
      changed,
      processed: sg.processed + ag.processed,
      observations: sg.observations,
    };
    await db.runTransaction(async (t) => {
      await guard(t);
      t.set(snap, {
        version,
        index,
        medians: { s: sg.median, a: ag.median },
        fence,
        generated: now,
        validUntil: Math.min(now + day, ...eligible.map((r) => r.deadline)),
        stats,
      });
      t.update(job, { state: "complete", until: 0 });
    });
    return stats;
  } catch (e) {
    await db.runTransaction(async (t) => {
      if ((await t.get(job)).data()?.owner === owner)
        t.update(job, { state: "failed", until: 0 });
    });
    throw e;
  }
}
export async function graphRead(
  db,
  ids,
  {
    artist = false,
    category,
    confidence = 0,
    limit = 25,
    journey = false,
    gems = false,
  } = {},
) {
  return db.runTransaction(
    async (t) => {
      const state = await t.getAll(...refs(db)),
        s = state[0].data();
      if (state[1].data()?.rebuilding) return { state: "rebuilding", rows: [] };
      if (
        !s ||
        s.version !== version ||
        s.fence !== stamp(state) ||
        s.validUntil <= Date.now()
      )
        return { state: "stale", rows: [] };
      const cache = new Map();
      async function lookup(id) {
        if (cache.has(id)) return cache.get(id);
        const k = (artist ? "a" : "s") + id,
          h = s.index[k];
        const doc = h ? (await t.get(db.doc(path(k, h)))).data() : null;
        if (h && (!doc || invalidSeed(doc, id)))
          throw Error("Incomplete graph");
        const all = (doc?.rows || []).filter(
          (e) =>
            e.confidence >= confidence &&
            (!gems ||
              (e.popularity < s.medians[k[0]] &&
                e.confidence >= 0.35 &&
                e.strength >= 0.25)),
        );
        const matches = category
          ? all.filter((e) => e.categories.includes(category))
          : [];
        const result = {
          seed: doc?.seed || null,
          rows: (matches.length ? matches : all).slice(0, limit),
          fallback: !!category && !matches.length,
        };
        cache.set(id, result);
        return result;
      }
      if (journey) {
        const queue = [[ids[0]]],
          seen = new Set(ids.slice(0, 1));
        while (queue.length && cache.size < 12) {
          const route = queue.shift();
          if (route.length > 4) continue;
          for (const e of (await lookup(route.at(-1))).rows.slice(0, 10)) {
            if (e.id === ids[1])
              return {
                state: "ready",
                path: [...route, e.id],
                titles: [
                  ...route.map((id) => cache.get(id).seed.title),
                  e.title,
                ],
              };
            if (!seen.has(e.id) && seen.size < 40) {
              seen.add(e.id);
              queue.push([...route, e.id]);
            }
          }
        }
        return { state: "no-supported-path", path: [] };
      }
      const groups = [];
      for (const id of ids) groups.push(await lookup(id));
      const rows = groups
        .flatMap((g) => g.rows)
        .filter((e) => !ids.includes(e.id));
      let status = rows.length ? "ready" : "insufficient";
      if (
        ids.length === 1 &&
        !groups[0].seed &&
        !(await t.get(db.doc((artist ? "artists/" : "songs/") + ids[0]))).exists
      )
        status = "unknown";
      return { state: status, version, generated: s.generated, rows, groups };
    },
    { readOnly: true },
  );
}
function invalidSeed(doc, id) {
  return doc.version !== version || doc.seed?.id !== id;
}
export async function graphAPI({
  db,
  cfg,
  ip,
  event,
  path,
  q,
  h,
  throttle,
  reply,
}) {
  const op = path.split("/")[1],
    post = ["journey", "extend"].includes(op);
  if (
    ![
      "status",
      "similar",
      "neighbors",
      "artists",
      "categories",
      "journey",
      "extend",
    ].includes(op) ||
    path !== (op === "extend" ? "recommendations/" : "graph/") + op
  )
    return reply(404, "MISSING");
  if (event.httpMethod !== (post ? "POST" : "GET")) return reply(405, "METHOD");
  if (
    !enabled("PROCESS") ||
    !flag(op === "artists" ? "ARTISTS" : "SONGS") ||
    (["similar", "extend"].includes(op) && !flag("RECOMMEND")) ||
    (op === "journey" && !flag("JOURNEY"))
  )
    return reply(503, "DISABLED");
  if (
    event.path.length > 1000 ||
    event.isBase64Encoded ||
    Buffer.byteLength(event.body || "") > 1024
  )
    return reply(413, "SIZE");
  await throttle(db, cfg, ip, "graph", 45);
  if (op === "status")
    return reply(200, {
      explorer: flag("EXPLORER"),
      journey: flag("JOURNEY"),
      gems: flag("GEMS"),
      recommend: flag("RECOMMEND"),
      artists: flag("ARTISTS"),
    });
  if (post) {
    if (!/^application\/json(;|$)/i.test(h["content-type"] || ""))
      return reply(415, "JSON_REQUIRED");
    try {
      q = JSON.parse(event.body);
    } catch {
      return reply(400, "INVALID");
    }
  }
  if (
    !q ||
    typeof q !== "object" ||
    Object.keys(q).some(
      (k) =>
        ![
          "route",
          post ? "ids" : "id",
          "category",
          "confidence",
          "limit",
          "gems",
        ].includes(k),
    )
  )
    return reply(400, "INVALID");
  for (const k of ["limit", "confidence"])
    if (
      q[k] !== undefined &&
      (!["string", "number"].includes(typeof q[k]) ||
        !/^([0-9]{1,2})([.][0-9]{1,6})?$/.test(String(q[k])))
    )
      return reply(400, "INVALID");
  const ids = post ? q.ids : [q.id],
    limit = Number(q.limit ?? 25),
    confidence = Number(q.confidence ?? 0);
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 4 ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id)) ||
    (op === "journey" && ids.length !== 2) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50 ||
    !(confidence >= 0 && confidence <= 1) ||
    (q.category !== undefined && !taxonomy.some((c) => c.id === q.category)) ||
    (q.gems !== undefined && (!flag("GEMS") || q.gems !== "1"))
  )
    return reply(400, "INVALID");
  // Reserve an upper bound on graph document reads before any traversal.
  const charge = op === "journey" ? 18 : 6 + ids.length;
  const budget = db.doc(
    "cloudBudget/graph-reads-" +
      Math.floor(Date.now() / day) +
      "-" +
      parseInt(ids[0][0], 16),
  );
  const reserved = await db.runTransaction(async (t) => {
    const used = (await t.get(budget)).data()?.reads || 0;
    if (used + charge > 12500) return false;
    t.set(budget, { reads: used + charge });
    return true;
  });
  if (!reserved) return reply(429, "GRAPH_BUDGET");
  return reply(
    200,
    await graphRead(db, ids, {
      artist: op === "artists",
      category: q.category,
      limit,
      confidence,
      journey: op === "journey",
      gems: !!q.gems,
    }),
  );
}

// Offline operator checks inspect only the current published manifest.
export async function inspectGraph(db, validate = false) {
  if (!flag("DIAGNOSTICS")) throw Error("Graph diagnostics disabled");
  const state = await db.getAll(...refs(db));
  const snapshot = state[0].data();
  if (!snapshot) return { state: "empty" };
  const entries = Object.entries(snapshot.index);
  const stale =
    snapshot.fence !== stamp(state) ||
    snapshot.validUntil <= Date.now() ||
    state[1].data()?.rebuilding === true;
  if (validate) {
    if (stale) throw Error("Stale snapshot");
    for (let i = 0; i < entries.length; i += 50) {
      const batch = entries.slice(i, i + 50);
      const docs = await db.getAll(
        ...batch.map(([k, h]) => db.doc(path(k, h))),
      );
      for (const [j, d] of docs.entries()) {
        const data = d.data(),
          id = batch[j][0].slice(1);
        if (
          !data ||
          invalidSeed(data, id) ||
          data.rows.length > 50 ||
          new Set(data.rows.map((e) => e.id)).size !== data.rows.length ||
          data.rows.some(
            (e, n) =>
              e.id === id ||
              e.count < 3 ||
              !(e.confidence > 0 && e.confidence <= 1) ||
              !(e.strength > 0 && e.strength <= 1.00000001) ||
              (n && e.score > data.rows[n - 1].score),
          )
        )
          throw Error("Invalid neighborhood " + id);
      }
    }
  }
  return {
    state: stale ? "stale" : "ready",
    validated: validate,
    ...snapshot.stats,
    neighborhoods: entries.length,
    checkpointBatches: Math.ceil(entries.length / 50),
    maxQueryDocumentReads: 18,
  };
}
