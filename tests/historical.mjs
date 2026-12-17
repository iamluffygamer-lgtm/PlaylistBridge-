import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { prepare, parse, eligibility } from "../scripts/historical.mjs";
const dir = mkdtempSync(join(tmpdir(), "pb-synthetic-"));
const path = join(dir, "firestore-backup.json");
const createdAt = { _seconds: 100, _nanoseconds: 0 };
const playlist = (songs) => ({
  songs,
  views: 0,
  platform: "spotify",
  createdAt,
});
const lookup = (videoId) => ({ source: "scrape", createdAt, videoId });
try {
  const base = "Ｔｅｓｔ – Tune";
  const p = parse(base);
  assert.equal(p.clean, "test - tune");
  assert.deepEqual(
    p.guesses.map((g) => [g.title, g.artist]),
    [
      ["tune", "test"],
      ["test", "tune"],
    ],
  );
  assert.equal(parse("Tune by Band").guesses[0].artist, "band");
  assert.deepEqual(parse("Band feat. Guest - Tune").featured, ["guest"]);
  assert.equal(parse("Solo").status, "unparsed");
  const aliases = new Set();
  for (const v of ["live", "acoustic", "cover", "remix"]) {
    const r = parse("Band - Tune (" + v + ")");
    assert.equal(r.version, v);
    aliases.add(r.guesses[0].alias);
  }
  assert.equal(aliases.size, 4);
  for (const x of [
    null,
    " ",
    "12345 | 23456",
    "Tune; Tune",
    "https://invalid.test",
    "a\nb",
    "a - b - c",
    "?",
    "a".repeat(513),
  ])
    assert(parse(x).issue);
  const data = {
    "playlists/a": playlist([base, "solo", "Solo"]),
    "playlists/b": playlist(["SOLO", "Test – Tune"]),
    "playlists/c": playlist(Array.from({ length: 25 }, (_, i) => "T" + i)),
    "playlists/d": playlist(["a;b", null, " "]),
    "songs/test": lookup("abc12345678"),
    "songs/TEST": lookup("abc12345679"),
    "songs/alias": lookup("abc12345678"),
    "songs/invalid": lookup("x"),
    "playlists/broken": {},
  };
  writeFileSync(path, JSON.stringify(data));
  const dry = await prepare(dir, { dry: true });
  assert.deepEqual(readdirSync(dir), ["firestore-backup.json"]);
  assert.equal(dry.stats.distinctSets, 2);
  assert.equal(dry.stats.duplicateSets, 1);
  assert.equal(dry.stats.potentialPairs, 301);
  assert.equal(dry.stats.smallSetSample, 1);
  assert.equal(dry.stats.largeSets, 1);
  assert.equal(dry.stats.conflictingQueries, 1);
  assert.equal(dry.stats.sharedVideos, 1);
  assert.equal(dry.stats.issues["invalid-video"], 1);
  assert.equal(dry.stats.issues["invalid-text"], 2);
  assert.equal(dry.stats.issues["invalid-list"], 1);
  assert.equal(dry.preview.eligible, 0);
  assert.equal(dry.preview.relationships, 0);
  assert.equal(
    eligibility(
      Object.fromEntries(
        eligibility().missing.map((k) => [k, "self-asserted"]),
      ),
    ).eligible,
    false,
  );
  assert.equal((await prepare(dir, { limit: 3 })).stopped, 3);
  assert.deepEqual(await prepare(dir), dry);
  const out = join(
    dir,
    readdirSync(dir).find((f) => f.startsWith("prepared-")),
  );
  const read = () =>
    readdirSync(out)
      .filter((f) => /\.jsonl?$/.test(f))
      .map((f) => readFileSync(join(out, f), "utf8"));
  const first = read();
  assert.equal(first.length, 7);
  for (const text of first)
    for (const line of text.trim().split("\n")) {
      const row = JSON.parse(line);
      assert(!row.eligible && !row.verified && !row.merge);
    }
  await prepare(dir);
  assert.deepEqual(read(), first);
  writeFileSync(
    path,
    JSON.stringify({
      "playlists/z": playlist(["a".repeat(65515) + '🪷}, "\\', "B"]),
    }),
  );
  assert.equal((await prepare(dir, { dry: true })).stats.appearances, 2);
  for (const invalid of ['{"a":{}', '{"a":{},}', "[]", '{"a":{},"a":{}}']) {
    writeFileSync(path, invalid);
    await assert.rejects(prepare(dir, { dry: true }));
  }
  console.log(
    "PASS synthetic parsing, versions, invalid records, conflicts, deduplication, streaming, eligibility, checkpoint and deterministic output",
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
