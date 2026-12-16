import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import {
  candidate,
  check,
  shape,
  digest,
  records,
  resolve,
} from "./catalog.mjs";
import { taxonomy } from "../../classification.js";
import { manages } from "./publishing.mjs";
export const enabled = (name) => process.env["PB_INTEL_" + name] === "true";
export const day = 86400000;
export function setting(key, fallback, max, min = 1) {
  const value = Number(process.env["PB_INTEL_" + key] ?? fallback);
  if (!Number.isSafeInteger(value) || value < min || value > max)
    throw Error("Configuration");
  return value;
}
const tokenHash = (t) => createHash("sha256").update(t).digest("hex");
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const fields = [
  "schema",
  "notice",
  "action",
  "classifier",
  "consent",
  "operation",
  "revision",
  "tracks",
  "labels",
  "fingerprint",
];
function validate(b) {
  shape(b, fields);
  check(
    b.schema === 2 &&
      b.notice === 2 &&
      b.classifier === 2 &&
      b.consent === true &&
      ["once", "save"].includes(b.action) &&
      typeof b.operation === "string" &&
      uuid.test(b.operation) &&
      Number.isSafeInteger(b.revision) &&
      b.revision >= 0,
  );
  check(
    Array.isArray(b.tracks) &&
      b.tracks.length >= 1 &&
      b.tracks.length <= 24 &&
      Array.isArray(b.labels) &&
      b.labels.length <= 3 &&
      b.labels.length >= 1,
  );
  const tracks = b.tracks.map(candidate);
  check(
    digest(
      b.tracks
        .map((t) => JSON.stringify([t.title, t.artist, t.version, t.featured]))
        .sort(),
    ) === b.fingerprint,
  );
  const labels = b.labels
    .map((l) => {
      shape(l, ["id", "confidence", "source"]);
      check(
        taxonomy.some((c) => c.id === l.id) &&
          (l.source === "selected"
            ? l.confidence === 1
            : l.source === "inferred" && [0.8, 0.95].includes(l.confidence)),
      );
      return l;
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  check(new Set(labels.map((l) => l.id)).size === labels.length);
  return {
    tracks: [...new Map(tracks.map((s) => [s.alias, s])).values()],
    labels,
  };
}
const lockKeys = (ids) => {
  const keys = [digest(ids)];
  if (ids.length >= 5)
    for (let i = 0; i < ids.length; i++)
      keys.push(digest(ids.filter((_, j) => i !== j)));
  return keys;
};
export function queue(t, db, id, rev, now) {
  t.set(db.doc("aggregationJobs/" + id), {
    id,
    rev,
    state: "pending",
    attempts: 0,
    queued: now,
  });
}
export function invalidate(t, db, id) {
  t.set(
    db.doc("intelligenceMetrics/fence-" + (parseInt(id[0], 16) % 4)),
    { revision: FieldValue.increment(1) },
    { merge: true },
  );
}
function mark(t, db, id, action, now) {
  t.create(db.collection("shareAudit").doc(), {
    operation: "intelligence-" + action,
    id,
    time: now,
    expiresAt: new Date(now + 30 * day),
  });
}
export async function withdraw(db, id, secret, expiry = false) {
  return db.runTransaction(async (t) => {
    const ref = db.doc("contributionReceipts/" + id);
    const receipt = (await t.get(ref)).data();
    if (!receipt || (!expiry && !manages(secret, receipt.digest)))
      return [403, "INVALID_RECEIPT"];
    if (receipt.state !== "active" || (expiry && receipt.deadline > Date.now()))
      return [200, { id, state: receipt.state }];
    const now = Date.now(),
      revision = receipt.revision + 1,
      state = expiry ? "expired" : "withdrawn";
    t.update(ref, { state, revision, expiresAt: new Date(now + 30 * day) });
    t.update(db.doc("contributions/" + id), { state, revision });
    queue(t, db, id, revision, now);
    invalidate(t, db, id);
    mark(t, db, id, state, now);
    return [200, { id, state, revision }];
  });
}
async function ingest(db, cfg, b, secret) {
  const { tracks, labels } = validate(b);
  const id = digest(["receipt", secret]),
    now = Date.now(),
    deadline = now + setting("DAYS", 30, 90) * day;
  const fingerprint = digest([b.fingerprint, labels, b.action, b.revision]);
  const ref = (path) => db.doc(path);
  const receipt = ref("contributionReceipts/" + id),
    obs = ref("contributions/" + id);
  const op = ref("shareOperations/intel-" + b.operation);
  const shards = 8;
  const limit = setting("DAILY", 1000, 100000);
  const slot =
    parseInt(digest(b.operation).slice(0, 8), 16) % Math.min(limit, shards);
  const budget = ref("cloudBudget/intel-" + Math.floor(now / day) + "-" + slot);
  const quota = Math.floor(limit / shards) + (slot < limit % shards ? 1 : 0);
  return db.runTransaction(
    async (t) => {
      const [operation, prior, previous, usage] = await t.getAll(
        op,
        receipt,
        obs,
        budget,
      );
      if (operation.exists) {
        const r = operation.data();
        return r.id === id && r.fingerprint === fingerprint
          ? [
              200,
              {
                id,
                state: prior.data()?.state || "expired",
                revision: prior.data()?.revision || r.revision,
              },
            ]
          : [409, "REPLAY"];
      }
      const old = previous.data();
      if (
        (prior.data()?.revision || 0) !== b.revision ||
        (prior.exists &&
          (prior.data().state !== "active" || prior.data().deadline <= now))
      )
        return [409, "STALE"];
      if ((usage.data()?.count || 0) >= quota) return [429, "DAILY_LIMIT"];
      const aliases = new Map(
        (
          await t.getAll(...tracks.map((s) => ref("songAliases/" + s.alias)))
        ).map((s) => [s.id, s.data()]),
      );
      const mapping = tracks.map((s) => ({ input: s, ...resolve(s, aliases) }));
      const ids = [...new Set(mapping.map((r) => r.id))].sort();
      const keys = lockKeys(ids);
      const locks = await t.getAll(
        ...keys.map((k) => ref("contributionFingerprints/" + k)),
      );
      if (
        locks.some(
          (l) => l.exists && l.data().owner !== id && l.data().until > now,
        )
      )
        return [409, "DUPLICATE"];
      const set = digest([ids, labels.map((l) => l.id)]);
      if (set === old?.set)
        return [200, { id, state: "active", revision: b.revision }];
      const existing = await t.getAll(...ids.map((i) => ref("songs/" + i)));
      const revision = b.revision + 1;
      for (const doc of existing) {
        const r = mapping.find((x) => x.id === doc.id);
        if (doc.exists) t.update(doc.ref, { last: now });
        else {
          if (r.status === "verified") throw Error("Missing verified mapping");
          const entry = records(r.input, r.id, now);
          t.create(doc.ref, entry.song);
          for (const artist of entry.artists)
            t.create(ref("artists/" + artist.id), artist);
          t.set(ref("songAliases/" + r.input.alias), {
            songId: r.id,
            version: r.input.version,
            verified: false,
            source: "contributor",
          });
        }
      }
      for (const l of locks)
        t.set(l.ref, {
          owner: id,
          until: deadline,
          expiresAt: new Date(deadline),
        });
      const row = { ids, labels, time: now };
      t.set(obs, {
        ...row,
        id,
        revision,
        set,
        action: b.action,
        notice: b.notice,
        schema: 2,
        classifier: 2,
        deadline,
        state: "active",
        applied: old?.applied || null,
        evidence: mapping.map((r) => [r.input.alias, r.id].join(":")),
      });
      t.set(receipt, {
        digest: tokenHash(secret),
        revision,
        state: "active",
        deadline,
      });
      t.create(op, {
        id,
        revision,
        fingerprint,
        expiresAt: new Date(deadline + 30 * day),
      });
      t.set(
        budget,
        {
          count: FieldValue.increment(1),
          bytes: FieldValue.increment(Buffer.byteLength(JSON.stringify(b))),
          expiresAt: new Date(now + 7 * day),
        },
        { merge: true },
      );
      queue(t, db, id, revision, now);
      if (old) invalidate(t, db, id);
      mark(t, db, id, b.action, now);
      return [201, { id, revision, state: "active" }];
    },
    { maxAttempts: 4 },
  );
}
export async function intelligence({
  db,
  cfg,
  h,
  ip,
  event,
  path,
  q,
  throttle,
  reply,
}) {
  const op = path.split("/")[1],
    read = event.httpMethod === "GET";
  if (event.path.length > 1000 || path !== "intelligence/" + op)
    return reply(404, "MISSING");
  const write = ["contribute", "withdraw"].includes(op);
  if (write ? event.httpMethod !== "POST" : !read) return reply(405, "METHOD");
  if (Buffer.byteLength(event.body || "") > 24576 || event.isBase64Encoded)
    return reply(413, "TOO_LARGE");
  if (!enabled("PROCESS")) return reply(503, "DISABLED");
  if (op === "contribute" && !enabled("INGEST")) return reply(503, "DISABLED");
  await throttle(
    db,
    cfg,
    ip,
    "intel-" + (read ? "read" : op),
    read ? 90 : op === "withdraw" ? 40 : 15,
  );
  if (read) {
    if (op === "status")
      return reply(200, {
        ingest: enabled("INGEST"),
        recommend: enabled("RECOMMEND"),
        ranking: enabled("RANK"),
      });
    if (op === "categories") return reply(200, { taxonomy });
    if (!enabled("RANK") || !enabled("RECOMMEND"))
      return reply(503, "DISABLED");
    const { query } = await import("./rankings.mjs");
    return reply(...(await query(db, op, q)));
  }
  const token = h.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1];
  if (!token) return reply(401, "CAPABILITY_REQUIRED");
  if (!/^application\/json(?:;|$)/i.test(h["content-type"] || ""))
    return reply(415, "JSON_REQUIRED");
  let result;
  try {
    const b = JSON.parse(event.body);
    if (op === "withdraw") {
      shape(b, ["id"]);
      check(typeof b.id === "string" && /^[a-f0-9]{64}$/.test(b.id));
      result = await withdraw(db, b.id, token);
    } else {
      check(h["idempotency-key"] === b.operation);
      result = await ingest(db, cfg, b, token);
    }
  } catch (e) {
    if (!(e instanceof TypeError || e instanceof SyntaxError)) throw e;
    result = [400, "INVALID"];
  }
  if (result[0] === 400 || result[1] === "DUPLICATE") {
    const field = result[0] === 400 ? "invalid" : "duplicate";
    await db
      .doc("intelligenceMetrics/rejections-" + Math.floor(Math.random() * 8))
      .set({ [field]: FieldValue.increment(1) }, { merge: true });
  }
  return reply(...result);
}
