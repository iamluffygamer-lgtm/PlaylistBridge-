// Local-only audit. No imports from the Firebase worker or HTTP adapters.
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import {
  createReadStream,
  readFileSync,
  mkdirSync,
  lstatSync,
  existsSync,
  openSync,
  closeSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { norm, identity } from "../identity.js";
import { candidate, digest } from "../netlify/lib/catalog.mjs";
import { taxonomy } from "../classification.js";
import { pairs, version } from "../netlify/lib/relationships.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const dependencies = [
  "scripts/historical.mjs",
  "identity.js",
  "classification.js",
  "netlify/lib/catalog.mjs",
  "netlify/lib/relationships.mjs",
];
const spec = digest([
  process.versions.node,
  process.versions.unicode,
  ...dependencies.map((f) => readFileSync(join(root, f), "utf8")),
]);
export function eligibility(evidence = {}) {
  const missing = [
    "originalPurpose",
    "informedConsent",
    "metadataPermission",
    "withdrawalMapping",
    "reviewApproval",
  ].filter((k) => typeof evidence[k] !== "string" || !evidence[k].trim());
  return {
    missing,
    state: missing.length ? "excluded" : "requires-independent-validation",
    eligible: false,
  };
}
export function parse(raw) {
  if (typeof raw !== "string") return { issue: "non-text" };
  const label = norm(raw);
  if (!label || !/[\p{L}\p{N}]/u.test(label))
    return { issue: "empty-or-symbols" };
  if (raw.length > 512 || label.length > 512) return { issue: "overlength" };
  if (/https?:|www\.|@|[<>\uFFFD]|\p{Cs}/iu.test(raw))
    return { issue: "link-or-unsafe" };
  if (
    /[\r\n;|]|\s\/\s|(?:^|\s)\d+[.)]\s.+\s\d+[.)]\s|\s[-–—]\s.+,\s+.+\s[-–—]\s/u.test(
      raw,
    )
  )
    return { issue: "possible-multiple-or-compound" };
  if (parseUnsafe(raw)) return { issue: "control-or-format" };
  const clean = label
    .replace(/[‘’]/gu, "'")
    .replace(/[“”]/gu, '"')
    .replace(/[‐‑‒–—−]/gu, "-");
  const parts = clean.split(/\s+-\s+/);
  const by = clean.split(/\s+by\s+/);
  let hypotheses = [];
  if (parts.length === 2 && by.length === 1) {
    hypotheses = [
      ["artist-first", parts[1], parts[0]],
      ["title-first", parts[0], parts[1]],
    ];
  } else if (by.length === 2 && parts.length === 1) {
    hypotheses = [["by-syntax", by[0], by[1]]];
  } else if (
    parts.length > 2 ||
    by.length > 2 ||
    (parts.length === 2 && by.length > 1)
  )
    return { issue: "ambiguous-separators" };
  else if (/^[-–—]|[-–—]$/.test(clean))
    return { issue: "incomplete-separator" };
  const info = identity({ title: clean });
  // Preserve complete text, including version qualifiers. Keep featured credits
  // within the side of the delimiter where they were written.
  const credits = (by.length === 2 ? by : parts).flatMap(
    (part) => identity({ title: part }).featured,
  );
  try {
    const guesses = hypotheses.map(([order, title, artist]) => {
      const song = candidate({
        title,
        artist,
        featured: credits,
        version: info.recordingVersion,
      });
      return { order, ...song };
    });
    return {
      clean,
      version: info.recordingVersion,
      featured: credits,
      guesses,
      status:
        guesses.length === 2
          ? "ambiguous-order"
          : guesses.length
            ? "provisional"
            : "unparsed",
    };
  } catch {
    return { issue: "catalog-contract" };
  }
}

// Split a Firestore path map at depth-one commas only. JSON.parse validates
// each individual member. Large or broken inputs stop before publication.
async function* members(file, hash) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let depth = 0,
    quoted = false,
    escape = false,
    done = false,
    part = "",
    count = 0;
  for await (const chunk of createReadStream(file)) {
    hash.update(chunk);
    // Decode across chunks with a fatal decoder to avoid silently changing labels.
    const str = decoder.decode(chunk, { stream: true });
    let start = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (!depth) {
        if (/\s/.test(ch)) continue;
        if (done || ch !== "{") throw Error("invalid input");
        depth = 1;
        start = i + 1;
        continue;
      }
      if (quoted) {
        if (escape) escape = false;
        else if (ch === "\\") escape = true;
        else if (ch === '"') quoted = false;
        continue;
      }
      if (ch === '"') {
        quoted = true;
        continue;
      }
      if (depth === 1 && (ch === "," || ch === "}")) {
        part += str.slice(start, i);
        if (part.trim() || count || ch === ",") {
          const row = Object.entries(JSON.parse("{" + part + "}"));
          if (row.length !== 1) throw Error("invalid member");
          yield row[0];
          count++;
        }
        part = "";
        start = i + 1;
        if (ch === "}") {
          depth = 0;
          done = true;
        }
      } else if (ch === "{" || ch === "[") depth++;
      else if (ch === "}" || ch === "]") depth--;
    }
    if (depth) part += str.slice(start);
    if (part.length > 2 ** 21) throw Error("oversized record");
  }
  decoder.decode();
  if (!done || depth || quoted) throw Error("truncated input");
}
async function checksum(file) {
  const h = createHash("sha256");
  for await (const chunk of createReadStream(file)) h.update(chunk);
  return h.digest("hex");
}
const timestamp = (x) =>
  Number.isSafeInteger(x?._seconds) &&
  Number.isInteger(x?._nanoseconds) &&
  x._nanoseconds >= 0 &&
  x._nanoseconds < 1e9;
export async function prepare(dir, { dry = false, limit = Infinity } = {}) {
  const input = join(dir, "firestore-backup.json");
  if (!lstatSync(dir).isDirectory() || !lstatSync(input).isFile())
    throw Error("invalid file");
  const fingerprint = await checksum(input);
  const out = join(
    dir,
    "prepared-" + fingerprint.slice(0, 16) + "-" + spec.slice(0, 12),
  );
  if (!dry) {
    mkdirSync(out, { recursive: true, mode: 0o700 });
    if (!lstatSync(out).isDirectory()) throw Error("invalid directory");
  }
  const path = join(out, "checkpoint.sqlite");
  if (!dry && existsSync(path) && !lstatSync(path).isFile())
    throw Error("invalid checkpoint");
  const db = new DatabaseSync(dry ? "" : path);
  try {
    db.exec(`pragma temp_store=FILE; pragma cache_size=-8192;
 create table if not exists meta(id text primary key, n integer, prefix text);
 create table if not exists docs(id text primary key,kind text,platform text,sz integer,stamp text,art integer,source text,exact text,sid text,valid integer,tabs integer,repeats integer);
 create table if not exists labels(id text primary key,label text,parsed text,problem text,uses integer default 0,variant text);
 create table if not exists lookups(ref text primary key,q text,video text,valid integer);
 create table if not exists sets(id text primary key,ids text,n integer,sampled integer);
 create table if not exists issues(ref text,pos integer,reason text,labelId text);
 create index if not exists byset on docs(sid);
 create index if not exists byquery on lookups(q);
 create index if not exists byvideo on lookups(video);
 create index if not exists byvariant on labels(variant);`);
    const statements = new Map();
    function sql(q) {
      if (!statements.has(q)) statements.set(q, db.prepare(q));
      return statements.get(q);
    }
    const one = (q) => Object.values(sql(q).get())[0];
    const signature = fingerprint + spec;
    db.exec("begin immediate");
    sql("insert or ignore into meta values(?,0,null)").run(signature);
    const { n: resume, prefix } = sql(
      "select n,prefix from meta where id=?",
    ).get(signature);
    const processed = createHash("sha256");
    let index = 0;
    const checkpoint = () => {
      sql("update meta set n=?,prefix=? where id=?").run(
        index,
        processed.copy().digest("hex"),
        signature,
      );
      db.exec("commit");
    };
    function label(text, usage) {
      const value = norm(text),
        id = digest(["label", value]);
      let row = sql("select problem from labels where id=?").get(id);
      if (!row) {
        const data = parse(value);
        row = { problem: data.issue || null };
        sql("insert into labels values(?,?,?,?,0,?)").run(
          id,
          value,
          JSON.stringify(data),
          row.problem,
          data.clean || null,
        );
      }
      if (usage) sql("update labels set uses=uses+1 where id=?").run(id);
      return { id, issue: row.problem };
    }
    const h = createHash("sha256");
    for await (const [key, raw] of members(input, h)) {
      processed.update(digest([key, raw]));
      if (++index <= resume) {
        if (index === resume && processed.copy().digest("hex") !== prefix)
          throw Error("checkpoint mismatch");
        continue;
      }
      const ref = digest(key),
        d = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
      const [, collection, query] =
        /^(songs|playlists)\/([^/]+)$/u.exec(key) || [];
      let tabs = 0,
        repeats = 0,
        valid = 1,
        sid = null,
        exact = null,
        size = null,
        platform = null,
        source = null;
      function issue(reason, pos = -1, labelId = null) {
        valid = 0;
        sql("insert into issues values(?,?,?,?)").run(
          ref,
          pos,
          reason,
          labelId,
        );
      }
      if (!timestamp(d.createdAt)) issue("invalid-createdAt");
      const fields =
        collection === "songs"
          ? ["videoId", "createdAt", "source"]
          : ["platform", "songs", "views", "createdAt", "artUrls"];
      if (Object.keys(d).some((k) => !fields.includes(k)))
        issue("unrecognized-fields");
      if (collection === "songs") {
        source = d.source === "scrape" ? "scrape" : "other";
        if (typeof d.source !== "string" || !d.source.trim())
          issue("missing-source");
        const video =
          typeof d.videoId === "string" && /^[a-zA-Z0-9_-]{11}$/.test(d.videoId)
            ? d.videoId
            : null;
        if (!video) issue("invalid-video");
        const q = label(query, false);
        if (!q.issue && parseUnsafe(query)) issue("raw-control");
        if (q.issue) issue(q.issue, -1, q.id);
        sql("insert into lookups values(?,?,?,?)").run(ref, q.id, video, valid);
      } else if (collection === "playlists") {
        platform = ["youtube", "yt_music", "spotify"].includes(d.platform)
          ? d.platform
          : "unknown";
        if (platform === "unknown") issue("invalid-platform");
        if (!Number.isSafeInteger(d.views) || d.views < 0)
          issue("invalid-views");
        if ("artUrls" in d && !Array.isArray(d.artUrls)) issue("invalid-art");
        if (
          !Array.isArray(d.songs) ||
          !d.songs.length ||
          d.songs.length > 10000
        )
          issue("invalid-list");
        else {
          size = d.songs.length;
          exact = digest(d.songs);
          const ids = new Set();
          let complete = true;
          for (const [i, text] of d.songs.entries()) {
            if (typeof text !== "string" || !norm(text)) {
              issue("invalid-text", i);
              complete = false;
              continue;
            }
            if (text.includes("\t")) tabs++;
            const t = label(text, true);
            if (ids.has(t.id)) repeats++;
            ids.add(t.id);
            if (t.issue) issue(t.issue, i, t.id);
            else if (parseUnsafe(text)) issue("raw-control", i, t.id);
          }
          if (complete) {
            const sorted = [...ids].sort();
            sid = digest(sorted);
            const n = sorted.length;
            sql("insert or ignore into sets values(?,?,?,?)").run(
              sid,
              JSON.stringify(sorted),
              n,
              n <= 24 ? pairs(sorted).length : null,
            );
          }
        }
      } else issue("unknown-path");
      sql("insert into docs values(?,?,?,?,?,?,?,?,?,?,?,?)").run(
        ref,
        collection || "unknown",
        platform,
        size,
        JSON.stringify(d.createdAt ?? null),
        Number("artUrls" in d),
        source,
        exact,
        sid,
        valid,
        tabs,
        repeats,
      );
      if (index === limit) {
        checkpoint();
        return { stopped: index };
      }
      if (index % 250 === 0) {
        checkpoint();
        db.exec("begin immediate");
      }
    }
    if (h.digest("hex") !== fingerprint || index < resume)
      throw Error("input changed");
    checkpoint();
    const counts = (q) =>
      Object.fromEntries(
        sql(q)
          .all()
          .map((r) => Object.values(r)),
      );
    const stats = {
      flaggedByCollection: counts(
        "select kind,count(*) from docs where valid=0 group by kind",
      ),
      fieldIssues: one(
        "select count(*) from issues where reason in ('invalid-createdAt','missing-source','invalid-video','invalid-platform','invalid-views','invalid-art','invalid-list','invalid-text','unrecognized-fields','unknown-path')",
      ),
      ...sql(
        "select sum(tabs) tabEntries,sum(repeats) repeatedAppearances,sum(repeats>0) listsWithRepeats from docs",
      ).get(),
      ...sql(
        "select count(*) totalLabels,count(problem) flaggedLabels,count(*)-count(problem) retainedLabels from labels",
      ).get(),
      ...sql(
        "select count(*) cleanSets,sum(n<=24) cleanSmallSets from sets where exists(select 1 from docs where sid=sets.id and valid=1)",
      ).get(),
      ...sql(
        "select count(distinct value) smallSetLabels from sets,json_each(sets.ids) where n<=24",
      ).get(),
      ...sql("select count(*) flaggedOccurrences from issues").get(),

      documents: one("select count(*) from docs"),
      collections: counts("select kind,count(*) from docs group by kind"),
      invalidOrFlaggedDocuments: one("select count(*) from docs where valid=0"),
      platforms: counts(
        "select platform,count(*) from docs where platform is not null group by platform",
      ),
      sources: counts(
        "select source,count(*) from docs where source is not null group by source",
      ),
      withArt: one("select sum(art) from docs"),
      sizes: counts(
        "select sz,count(*) from docs where sz is not null group by sz",
      ),
      ...sql(
        "select sum(sz) appearances,avg(sz) mean,min(sz) shortest,max(sz) longest,sum(sz>24) over24,count(exact)-count(distinct exact) exactDuplicates,count(sid)-count(distinct sid) duplicateSets from docs",
      ).get(),
      ...sql(
        "select count(*) distinctSets,sum(n*(n-1)/2) potentialPairs,sum(n>24) largeSets,sum(sampled) smallSetSample,sum(case when n<=24 then n*(n-1)/2 else 0 end) smallSetPairs from sets",
      ).get(),
      ...sql(
        "select count(distinct video) videos,count(distinct q) queries,count(*)-count(distinct q) duplicateQueries from lookups",
      ).get(),
      sharedVideos: one(
        "select count(*) from (select video from lookups where video is not null group by video having count(distinct q)>1)",
      ),
      conflictingQueries: one(
        "select count(*) from (select q from lookups group by q having count(distinct video)>1)",
      ),
      playlistLabels: one("select count(*) from labels where uses>0"),
      lookupOverlap: one(
        "select count(distinct q) from lookups join labels on labels.id=q where uses>0",
      ),
      statuses: counts(
        "select coalesce(problem,json_extract(parsed,'$.status')),count(*) from labels group by 1",
      ),
      issues: counts("select reason,count(*) from issues group by reason"),
      variants: one(
        "select count(*) from (select variant from labels where variant is not null group by variant having count(*)>1)",
      ),
      versions: one(
        "select count(*) from labels where json_extract(parsed,'$.version')<>''",
      ),
      featured: one(
        "select count(*) from labels where json_array_length(parsed,'$.featured')>0",
      ),
    };
    const preview = {
      policy: eligibility(),
      taxonomySize: taxonomy.length,
      assignedCategories: 0,
      graphVersion: version,
      eligible: 0,
      relationships: 0,
      firestoreReads: 0,
      firestoreWrites: 0,
      limits: { tracks: 24, observations: 2000, catalog: 6000 },
      potentialPairs: stats.potentialPairs,
      setsWithinSize: stats.distinctSets - stats.largeSets,
    };
    if (!dry) {
      function output(name, rows) {
        const tmp = join(out, name + ".part");
        if (existsSync(tmp) && !lstatSync(tmp).isFile())
          throw Error("invalid output");
        const fd = openSync(tmp, "w", 0o600);
        try {
          for (const row of rows) writeFileSync(fd, JSON.stringify(row) + "\n");
        } finally {
          closeSync(fd);
        }
        renameSync(tmp, join(out, name));
      }
      function* catalog() {
        for (const { id, label, parsed, uses } of sql(
          "select * from labels where problem is null order by id",
        ).iterate())
          yield { id, label, uses, ...JSON.parse(parsed), verified: false };
      }
      function* observations() {
        for (const r of sql("select * from sets order by id").iterate()) {
          yield {
            id: r.id,
            labels: JSON.parse(r.ids),
            eligible: false,
            sources: sql(
              "select id,platform,json_extract(stamp,'$.seconds') as seconds,exact,valid from docs where sid=? order by id",
            ).all(r.id),
          };
        }
      }
      function* aliases() {
        for (const row of sql(
          "select q from lookups group by q having count(distinct video)>1 order by q",
        ).iterate())
          yield {
            kind: "conflicting-query",
            label: row.q,
            videos: sql(
              "select distinct video from lookups where q=? and video is not null order by video",
            )
              .all(row.q)
              .map((r) => r.video),
            merge: false,
          };
        for (const row of sql(
          "select video,count(*) n from lookups where valid=1 group by video having count(distinct q)>1 order by video",
        ).iterate())
          yield {
            kind: "shared-video",
            video: row.video,
            labels: sql(
              "select distinct q from lookups where valid=1 and video=? order by q",
            )
              .all(row.video)
              .map((r) => r.q),
            merge: false,
          };
        for (const row of sql(
          "select variant from labels where variant is not null group by variant having count(*)>1 order by variant",
        ).iterate())
          yield {
            kind: "punctuation",
            labels: sql("select id from labels where variant=? order by id")
              .all(row.variant)
              .map((r) => r.id),
            merge: false,
          };
      }
      output("normalized-catalog.jsonl", catalog());
      output("candidate-aliases.jsonl", aliases());
      output(
        "lookup-cache.jsonl",
        sql(
          "select ref,q,video,source,json_extract(stamp,'$._seconds') as seconds,lookups.valid from lookups join docs on docs.id=ref order by ref",
        ).iterate(),
      );
      output("playlist-observations.jsonl", observations());
      output(
        "quarantined-records.jsonl",
        sql("select * from issues order by ref,pos,reason").iterate(),
      );
      output("dataset-statistics.json", [stats]);
      output("migration-preview.json", [preview]);
    }
    return { stats, preview };
  } finally {
    db.close();
  }
}
function parseUnsafe(text) {
  return /[\p{Cc}\p{Cf}]/u.test(text.replaceAll("\t", " "));
}
if (resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  process.umask(0o077);
  const args = process.argv.slice(2);
  try {
    if (args.length && !(args.length === 1 && args[0] === "--dry-run"))
      throw Error();
    console.log(
      JSON.stringify(
        await prepare(join(root, "private-data"), { dry: args.length > 0 }),
        null,
        2,
      ),
    );
  } catch {
    console.error(
      "Local audit stopped. Check input integrity, disk permissions, Node version and options. No import attempted.",
    );
    process.exitCode = 1;
  }
}
