import { boundedCache, serialize } from "./warm-cache.mjs";
const publicParts = boundedCache(64, 60000);
const admission = serialize(),
  prepaid = new Map();
import { createHash, createHmac } from "node:crypto";
import { FieldValue, FieldPath } from "firebase-admin/firestore";
import { issue, manages, publication, reserve } from "./publishing.mjs";
import { configuration, database } from "./environment.mjs";
const hash = (s) => createHash("sha256").update(s).digest("hex");
export const isId = (id) => /^s_[a-zA-Z0-9_-]{32}$/.test(id);
const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
function reply(statusCode, data) {
  return {
    statusCode,
    headers,
    body: JSON.stringify(statusCode < 400 ? { data } : { error: data }),
  };
}
function requireThat(ok, status = 400, code = "INVALID") {
  if (!ok) throw new Problem(status, code);
}
class Problem extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}
function snapshot(body, config) {
  let input;
  try {
    input = publication(body);
  } catch {
    throw new Problem(400, "INVALID_SNAPSHOT");
  }
  const { playlists, ...info } = input;
  const tracks = playlists.flatMap((p) => p.songs);
  requireThat(tracks.length <= config.limit, 413, "TRACK_LIMIT");
  return {
    playlists,
    info: {
      ...info,
      listed: info.visibility === "public",
      schema: 1,
      group: info.kind === "playlist" ? "playlists" : "collections",
      state: "active",
      bytes: Buffer.byteLength(JSON.stringify(input)),
      playlistCount: playlists.length,
      trackCount: tracks.length,
      uniqueCount: new Set(tracks.map((x) => x.normalize("NFKC").toLowerCase()))
        .size,
      items: playlists.map(({ name, cover, songs }, i) => ({
        id: String(i),
        name,
        cover,
        count: songs.length,
      })),
    },
  };
}
const active = (m) => {
  requireThat(m, 404, "MISSING");
  requireThat(
    m.state === "active",
    410,
    m.state === "deleted" ? "DELETED" : "REVOKED",
  );
};
const summary = ({ items, bytes, ...rest }) => rest;
const ttl = (hours) => new Date(Date.now() + hours * 3600000);
async function throttle(db, config, ip, action, limit, batch = false) {
  const key = createHmac("sha256", config.secret)
    .update(action + "|" + ip)
    .digest("hex");
  const run = (fn) =>
    db.runTransaction(
      (t) =>
        fn({
          read: async (path) => (await t.get(db.doc(path))).data(),
          set: (path, data) => t.set(db.doc(path), data),
        }),
      { maxAttempts: 4 },
    );
  const take = async () => {
    const now = Date.now(),
      window = Math.floor(now / 60000);
    const credit = prepaid.get(key);
    if (batch && credit?.window === window && credit.limit === limit) {
      prepaid.delete(key);
      return;
    }
    const used = await reserve(run, key, now, limit, batch);
    requireThat(used, 429, "RATE_LIMIT");
    if (used === 2) {
      if (prepaid.size >= 256) prepaid.delete(prepaid.keys().next().value);
      prepaid.set(key, { window, limit });
    }
  };
  return action === "session" ? admission(key, take) : take();
}
import { reasons } from "../../community.js";
async function discover(db, group, q) {
  requireThat(["collections", "playlists", "explore"].includes(group));
  const rank = q.sort === "updated" ? "updatedAt" : "createdAt";
  let query = db
    .collection("sharedCollections")
    .where("state", "==", "active")
    .where("visibility", "==", "public")
    .where("listed", "==", true);
  if (group !== "explore") query = query.where("group", "==", group);
  query = query.orderBy(rank, "desc").orderBy(FieldPath.documentId(), "desc");
  if (q.cursor) {
    requireThat(q.cursor.split(".").length === 2);
    const [time, id] = q.cursor.split(".");
    requireThat(/^\d{1,16}$/.test(time) && isId(id));
    query = query.startAfter(Number(time), id);
  }
  const rows = (await query.limit(13).get()).docs.map((doc) => doc.data());
  const last = rows[11];
  return {
    rows: rows.slice(0, 12).map(summary),
    cursor: rows.length > 12 ? last[rank] + "." + last.id : null,
  };
}
let inflight = 0;
export async function handler(event) {
  if (inflight >= 20) return reply(503, "BUSY");
  inflight++;
  try {
    return await execute(event);
  } catch (e) {
    return e instanceof Problem
      ? reply(e.status, e.message)
      : reply(503, "UNAVAILABLE");
  } finally {
    inflight--;
  }
}
async function execute(event) {
  const cfg = configuration();
  const h = Object.fromEntries(
    Object.entries(event.headers || {}).map(([k, v]) => [k.toLowerCase(), v]),
  );
  const method = event.httpMethod;
  const q = event.queryStringParameters || {};
  const path = event.path.startsWith("/api/")
    ? event.path.slice(5)
    : q.route || "";
  const [scope, target, action, index, ...rest] = path.split("/");
  requireThat(
    !rest.length &&
      target &&
      [
        "sessions",
        "community",
        "share",
        "intelligence",
        "graph",
        "recommendations",
      ].includes(scope),
    404,
    "MISSING",
  );
  requireThat(!h.origin || h.origin === cfg.origin, 403, "ORIGIN");
  requireThat(method === "GET" || h.origin === cfg.origin, 403, "ORIGIN");
  const ip = h["x-nf-client-connection-ip"] || (cfg.local ? "local" : null);
  requireThat(ip, 503, "UNAVAILABLE");
  const db = database(cfg);
  if (scope === "sessions") {
    const { sessionAPI } = await import("./sessions.mjs");
    return sessionAPI({
      db,
      cfg,
      ip,
      event,
      path,
      q,
      h,
      throttle,
      reply,
      check: requireThat,
    });
  }
  if (scope === "graph" || scope === "recommendations") {
    const { graphAPI } = await import("./graph.mjs");
    return graphAPI({ db, cfg, ip, event, path, q, h, throttle, reply });
  }
  if (scope === "intelligence") {
    const { intelligence } = await import("./intelligence.mjs");
    return intelligence({ db, cfg, h, ip, event, path, q, throttle, reply });
  }
  if (path === "share/status" && method === "GET")
    return reply(200, { publish: cfg.publish, limit: cfg.limit });
  const creating = ["playlist", "folder", "collection"].includes(target);
  const read = method === "GET";
  const eventType = action === "engagement" || action === "report";
  const manage = !read && !eventType;
  requireThat(
    !event.isBase64Encoded &&
      Buffer.byteLength(event.body || "") <= (manage ? 540000 : 512),
    413,
    "TOO_LARGE",
  );
  await throttle(
    db,
    cfg,
    ip,
    read ? "read" : eventType ? action : creating ? "create" : "manage",
    read ? 240 : action === "report" ? 5 : eventType ? 60 : creating ? 10 : 45,
  );
  if (scope === "community") {
    requireThat(read && !action, 405, "METHOD");
    return reply(200, await discover(db, target, q));
  }
  if (target === "legacy") {
    requireThat(
      read && !index && /^[a-zA-Z0-9_-]{1,100}$/.test(action || ""),
      404,
      "MISSING",
    );
    const old = (await db.doc("playlists/" + action).get()).data();
    requireThat(
      Array.isArray(old?.songs) &&
        old.songs.length <= 500 &&
        old.songs.every((x) => typeof x === "string" && x.length <= 512),
      404,
      "MISSING",
    );
    return reply(200, {
      songs: old.songs,
      platform: ["youtube", "spotify", "yt_music"].includes(old.platform)
        ? old.platform
        : "spotify",
    });
  }
  requireThat(creating || isId(target), 404, "MISSING");
  const ref = db.collection("sharedCollections").doc(target);
  if (read) {
    requireThat(!creating, 405, "METHOD");
    let publicPart = false;
    const etag = '"' + target + "-" + index + "-" + Number(q.revision) + '"';
    const result = await db.runTransaction(
      async (t) => {
        const snap = await t.get(ref);
        const meta = snap.data();
        active(meta);
        if (q.revision)
          requireThat(String(meta.revision) === q.revision, 409, "STALE");
        if (!action && !index) return summary(meta);
        if (action === "playlists" && !index) {
          const start = Number(q.cursor || 0);
          requireThat(
            Number.isInteger(start) && start >= 0 && start <= meta.items.length,
          );
          return {
            rows: meta.items.slice(start, start + 10),
            cursor: start + 10 < meta.items.length ? String(start + 10) : null,
            revision: meta.revision,
          };
        }
        requireThat(
          action === "playlist" && /^\d{1,2}$/.test(index) && meta.items[index],
          404,
          "MISSING",
        );
        publicPart = !!q.revision && meta.visibility === "public";
        if (publicPart && h["if-none-match"] === etag) return null;
        const readPart = async () => {
          const doc = (await t.get(ref.collection("parts").doc(index))).data();
          requireThat(doc?.revision === meta.revision, 409, "STALE");
          return doc;
        };
        return publicPart
          ? publicParts(
              [
                cfg.projectId,
                etag,
                snap.updateTime.seconds,
                snap.updateTime.nanoseconds,
              ].join("/"),
              readPart,
            )
          : readPart();
      },
      { readOnly: true },
    );
    if (publicPart) {
      const response = result
        ? reply(200, result)
        : { statusCode: 304, body: "" };
      response.headers = {
        ...headers,
        "Cache-Control": "public, no-cache, must-revalidate",
        ETag: etag,
      };
      return response;
    }
    return reply(200, result);
  }
  const methods = creating
    ? !action && method === "POST"
    : action
      ? ["verify", "revoke", "rotate-token", "report", "engagement"].includes(
          action,
        ) && method === "POST"
      : ["PATCH", "DELETE"].includes(method);
  requireThat(methods && !index, 405, "METHOD");
  requireThat(
    (!creating && method !== "PATCH") || cfg.publish,
    503,
    "PUBLISH_DISABLED",
  );
  requireThat(
    /^application\/json(?:;|$)/i.test(h["content-type"] || ""),
    415,
    "JSON_REQUIRED",
  );
  let body;
  try {
    body = JSON.parse(event.body || "{}", (k, v) => {
      if (["__proto__", "constructor", "prototype"].includes(k)) throw Error();
      return v;
    });
  } catch {
    throw new Problem(400, "INVALID");
  }
  requireThat(body && typeof body === "object" && !Array.isArray(body));
  const token = h.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1];
  if (manage) requireThat(token, 401, "CAPABILITY_REQUIRED");
  const revision = Number(h["if-match"]);
  if (manage && !creating && action !== "verify")
    requireThat(
      Number.isSafeInteger(revision) && revision >= 1,
      428,
      "REVISION_REQUIRED",
    );
  const key = h["idempotency-key"];
  if (action !== "verify")
    requireThat(/^[a-f0-9-]{36}$/.test(key || ""), 400, "REQUEST_KEY");
  const nextDigest = h["x-next-digest"];
  if (action === "rotate-token")
    requireThat(
      /^[a-f0-9]{64}$/.test(nextDigest || "") && hash(token) !== nextDigest,
    );
  const publicationData =
    creating || method === "PATCH" ? snapshot(body, cfg) : null;
  if (publicationData)
    requireThat(!JSON.stringify(publicationData).includes(token));
  if (creating) requireThat(publicationData.info.kind === target);
  if (!publicationData && !eventType) requireThat(!Object.keys(body).length);
  const id = creating ? "s_" + issue().id : target;
  const doc = db.doc("sharedCollections/" + id),
    owner = db.doc("shareManagers/" + id);
  const receipt = db.doc(
    "shareOperations/" + hash([path, method, token || ip, key].join("|")),
  );
  const fingerprint = hash(JSON.stringify([body, h["if-match"], nextDigest]));
  const result = await db.runTransaction(
    async (t) => {
      const now = Date.now();
      if (action !== "verify") {
        const old = (await t.get(receipt)).data();
        if (old) {
          requireThat(old.fingerprint === fingerprint, 409, "REPLAY");
          return old.result;
        }
      }
      function finish(result) {
        t.create(receipt, { fingerprint, result, expiresAt: ttl(48) });
        if (manage)
          t.create(db.collection("shareAudit").doc(), {
            id,
            operation: action || method,
            time: now,
            expiresAt: ttl(720),
          });
        return result;
      }
      const current = creating ? null : (await t.get(doc)).data();
      if (eventType) {
        active(current);
        requireThat(Object.keys(body).length === 1);
        if (action === "report") {
          requireThat(
            typeof body.reason === "string" &&
              Object.hasOwn(reasons, body.reason),
          );
          t.create(db.collection("shareReports").doc(), {
            id,
            reason: body.reason,
            time: now,
            expiresAt: ttl(720),
          });
        } else {
          requireThat(["opens", "imports", "shares"].includes(body.event));
          t.update(doc, { [body.event]: FieldValue.increment(1) });
        }
        return finish({ accepted: true });
      }
      const manager = creating ? null : (await t.get(owner)).data();
      if (!creating) {
        requireThat(
          manager && manages(token, manager.digest),
          403,
          "INVALID_CAPABILITY",
        );
        if (action === "verify") return summary(current);
        requireThat(revision === current.revision, 409, "STALE");
        if (method !== "DELETE") active(current);
      }
      const next = (current?.revision || 0) + 1;
      const auth = {
        digest: creating ? hash(token) : manager.digest,
        revision: next,
        version: manager?.version || 1,
        updatedAt: now,
      };
      if (action === "rotate-token") {
        t.update(owner, {
          digest: nextDigest,
          version: auth.version + 1,
          updatedAt: now,
        });
        return finish({ id, revision: current.revision, state: "active" });
      }
      const budget = db.doc("cloudBudget/shares");
      const used = (await t.get(budget)).data()?.bytes || 0;
      const bytes =
        used - (current?.bytes || 0) + (publicationData?.info.bytes || 0);
      requireThat(
        !publicationData || bytes <= cfg.budget,
        507,
        "STORAGE_LIMIT",
      );
      t.set(budget, { bytes });
      const count = publicationData?.playlists.length || 0;
      for (let i = count; i < (current?.playlistCount || 0); i++)
        t.delete(doc.collection("parts").doc(String(i)));
      if (!publicationData) {
        const state = method === "DELETE" ? "deleted" : "revoked";
        t.set(doc, {
          id,
          state,
          revision: next,
          updatedAt: now,
          ...(state === "deleted" ? { expiresAt: ttl(48) } : {}),
        });
        if (state === "deleted") t.delete(owner);
        else t.set(owner, auth);
        return finish({ id, state, revision: next });
      }
      const { info, playlists } = publicationData;
      requireThat(creating || info.kind === current.kind);
      const meta = {
        ...info,
        id,
        revision: next,
        createdAt: current?.createdAt || now,
        updatedAt: now,
        opens: current?.opens || 0,
        imports: current?.imports || 0,
        shares: current?.shares || 0,
      };
      playlists.forEach((p, i) =>
        t.set(doc.collection("parts").doc(String(i)), { ...p, revision: next }),
      );
      if (creating) {
        t.create(doc, meta);
        t.create(owner, auth);
      } else {
        t.set(doc, meta);
        t.set(owner, auth);
      }
      return finish({ id, revision: next, state: "active" });
    },
    { maxAttempts: 4 },
  );
  return reply(creating ? 201 : 200, result);
}
