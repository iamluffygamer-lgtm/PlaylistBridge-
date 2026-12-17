import assert from "node:assert/strict";
import { analyze, bounds, summary, personalities } from "../dna.js";
import { pack, parse } from "../portable.js";
process.env.TZ = "America/New_York";
const now = +new Date(2026, 2, 9, 14);
assert.equal((bounds("7", now).end - bounds("7", now).start) / 3600000, 167);
const fall = bounds("weekly", +new Date(2026, 10, 1, 9));
assert.equal((fall.end - fall.start) / 3600000, 169);
assert.equal(new Date(bounds("weekly", now).start).getDay(), 1);
assert.equal(new Date(bounds("monthly", now).previous).getMonth(), 1);
assert.equal(new Date(bounds("yearly", now).previous).getFullYear(), 2025);
const base = {
  title: "Private title",
  artist: "Secret Band",
  genre: "Pop",
  language: "hi",
  duration: 300,
};
const event = (i, t = now - i * 60000) => ({
  id: String(i),
  track: base,
  time: t,
  seconds: 5,
  length: 300,
  position: 20,
});
const lists = [
  {
    id: "test",
    title: "Sad private list",
    tracks: [base, { ...base, title: "Never played" }],
  },
];
const empty = analyze({ history: [], lists, likes: [base] }, "all", now);
assert.equal(empty.saved, 2);
assert.equal(empty.liked, 1);
assert.equal(empty.current.n, 0);
const history = [
  event(0),
  { ...event(0), seconds: 7, completed: true, playlistId: "test" },
  event(1),
  {
    ...event(2),
    track: {
      title: "Private title",
      artist: " SECRET BAND ",
      recordingVersion: "live",
    },
  },
  { ...event(3), private: true },
  event(4, now + 1),
  null,
  { ...event(5), seconds: NaN },
];
const a = analyze({ history, lists }, "30", now);
const s = a.current;
assert.equal(s.n, 3);
assert.equal(s.seconds, 17);
assert.equal(s.completed, 1);
assert.equal(s.observed, 1);
assert.equal(s.songCount, 2);
assert.equal(s.artistCount, 1);
assert.equal(s.repeats, 1);
assert.equal(s.knownGenre, 2);
assert.equal(s.knownLanguage, 2);
assert.equal(s.tagged, 1);
assert.equal(s.tags[0].label, "Sad");
assert.deepEqual(
  s.aura,
  analyze({ history: history.toReversed(), lists }, "30", now).current.aura,
);
assert(
  !JSON.stringify(summary(s)).match(/Private|Secret Band|test|2026|title/i),
);
assert.equal(analyze({ history: [event(1)] }, "30", now).current.aura, null);
const ten = Array.from({ length: 10 }, (_, i) => event(i));
const full = analyze({ history: ten }, "all", now).current;
assert.equal(full.identities[0].id, "loyal");
assert.equal(full.identities[1].id, "repeat");
assert.equal(
  personalities({ ...full, times: [{ label: "Night", count: 10 }] })[0].id,
  "loyal",
);
assert.equal(personalities({ ...full, n: 9 }).length, 0);
const week = analyze(
  { history: [event(0), event(1, bounds("weekly", now).start - 1)] },
  "weekly",
  now,
);
assert.equal(week.current.n, 1);
assert.equal(week.before.n, 1);
assert.equal(week.current.newSongs, 0);
assert.equal(week.archive.length, 2);
const trail = [
  event(1, +new Date(2026, 2, 7, 12)),
  event(2, +new Date(2026, 2, 8, 12)),
  event(3),
  event(4, +new Date(2026, 1, 2)),
];
const year = analyze({ history: trail }, "yearly", now);
assert.equal(year.current.longest, 3);
assert.equal(year.current.months["2026-03"], 3);
assert.equal(analyze({ history: trail }, "monthly", now).before.n, 1);
const stored = pack(
  [],
  [],
  [{ ...event(0), id: crypto.randomUUID(), completed: true }],
);
const restored = await parse(new Blob([stored]));
assert.equal(analyze(restored, "all", now).current.completed, 1);
assert.equal(
  JSON.parse(pack([], [], [{ ...event(0), private: true }])).history.length,
  0,
);
const flagged = JSON.parse(stored);
flagged.history[0].private = true;
assert.equal(
  (await parse(new Blob([JSON.stringify(flagged)]))).history.length,
  0,
);
const old = JSON.parse(stored);
delete old.history[0].completed;
assert.equal(
  analyze(await parse(new Blob([JSON.stringify(old)])), "all", now).current
    .observed,
  0,
);
console.log(
  "PASS local dates, DST, separate library counts, duplicates, privacy, sparse profiles, aura, ties, recaps and portable history",
);
for (const n of [1000, 10000, 50000]) {
  const history = Array.from({ length: n }, (_, i) => ({
    ...event(i, now - i * 600000),
    track: {
      ...base,
      title: "Song " + (i % 3000),
      artist: "Artist " + (i % 500),
    },
  }));
  const samples = [];
  for (let j = 0; j < 6; j++) {
    const start = performance.now(),
      r = analyze({ history }, "yearly", now);
    samples.push(performance.now() - start);
    assert.equal(r.total, n);
  }
  console.log(
    n,
    "events · median ms",
    samples
      .slice(1)
      .sort((a, b) => a - b)[2]
      .toFixed(2),
  );
}
