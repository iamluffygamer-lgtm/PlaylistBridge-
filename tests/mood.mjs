import assert from "node:assert/strict";
import { interpret } from "../classification.js";
import { generate, refine, accepts, retrieve, terms } from "../mood.js";
import { key, track } from "../music.js";
import { starters, reviewedCollection } from "../mood-starters.js";
import { readFileSync } from "node:fs";
const corpus = [
  [
    "30 Hindi songs for a sad midnight drive, excluding Arijit Singh",
    ["Sad", "Late Night", "Driving"],
    "hi",
    30,
  ],
  ["Energetic music for a gym session", ["Energetic", "Workout"]],
  ["English indie songs for a rainy drive", ["Rainy Day", "Driving"], "en"],
  ["Calm instrumental music for studying", ["Calm", "Studying"]],
  ["Bollywood songs about being secretly in love", ["Crush", "Romantic"]],
  [
    "Hindi songs for missing someone at midnight",
    ["Longing", "Late Night"],
    "hi",
  ],
  ["not sad but happy", ["Happy"]],
  ["१० हिंदी गाने जिम के लिए", ["Workout"], "hi", 10],
  ["हिंदी उदास गाने", ["Sad"], "hi"],
  ["पढ़ाई के लिए शांत गाने", ["Studying", "Calm"]],
  ["raat ko yaad ke gaane", ["Late Night", "Longing"]],
  ["padhai ke liye sukoon", ["Studying", "Calm"]],
  ["20 gaane gym ke liye", ["Workout"], "", 20],
  ["अभ्यासासाठी शांत गाणी", ["Studying", "Calm"]],
  ["१० मराठी गाणी प्रेम", ["Romantic"], "mr", 10],
  ["रात्री आठवण", ["Late Night", "Longing"]],
  ["जुनी गाणी", ["Nostalgia"]],
  [
    "Start with calm songs and gradually become energetic",
    ["Calm", "Energetic"],
  ],
  ["sad and romantic", ["Sad", "Romantic"]],
  ["unmapped request xyz", []],
];
const state = { prefs: {}, lists: [], likes: [], historyRows: [], entries: [] };
const run = (q, extra = [], st = state) => refine(generate(q, st, [], extra));
let covered = 0,
  total = 0,
  requested = 0,
  diversity = 0;
for (const [text, tags, language = "", count = 20] of corpus) {
  const r = interpret(text);
  assert.deepEqual([...r.tags].sort(), [...tags].sort(), text);
  assert.equal(r.count, count);
  assert.equal(r.language, language);
  if (!tags.length) continue;
  const rows = run(r);
  total += rows.length;
  requested += count;
  if (rows.length) covered++;
  const arts = new Set(rows.map((x) => x.t.artist));
  diversity += arts.size;
  assert.equal(new Set(rows.map((x) => key(x.t))).size, rows.length);
  for (const x of rows) {
    assert(x.tags.some((c) => tags.includes(c)));
    assert(!language || x.t.language === language);
    assert(!r.voice || x.voice === r.voice);
    assert(!x.t.artist.includes("Arijit Singh") || !r.avoid.length);
    assert(!x.t.bpm && !x.t.energy && !x.t.valence);
  }
}
console.log({
  intents: corpus.length,
  covered,
  requests: corpus.length - 1,
  total,
  requested,
  diversity,
});
for (const s of [
  "hindi and english calm",
  "calm no vocals and instrumental",
  "sad music at 120 bpm",
  "unknown xyz",
  "sad songs without Adele",
  "गाने नहीं",
  "30 songs and 50 songs",
])
  assert(interpret(s).warnings.length, s);
assert.deepEqual(interpret("songs like Adele").artists, ["adele"]);
assert.deepEqual(interpret('songs similar to "Adele"').artists, ["adele"]);
assert.deepEqual(interpret('music like the song "X"').songRefs, ["x"]);
assert.deepEqual(interpret("sad but not happy").negative, ["Happy"]);
assert.deepEqual(interpret("happy without live versions").versions, ["live"]);
assert.deepEqual(interpret("calm then hopeful then motivational").stages, [
  "Calm",
  "Hopeful",
  "Motivational",
]);
const q = interpret("10 happy songs");
const hit = starters()[0];
assert(!accepts(hit, { ...q, language: "mr" }, {}));
assert(!accepts(hit, { ...q, avoid: ["The Beatles"] }, {}));
assert(!accepts(hit, { ...q, songs: [hit.t.title] }, {}));
assert(!accepts(hit, q, { disliked: [key(hit.t)] }));
assert(!accepts(hit, q, { hidden: ["the beatles"] }));
assert(
  !accepts(
    { ...hit, t: { ...hit.t, title: "Song (Live)" } },
    { ...q, versions: ["live"] },
    {},
  ),
);
assert(
  !accepts(
    { t: hit.t, origin: "provider" },
    { ...q, voice: "instrumental" },
    {},
  ),
);
assert(!accepts({ t: hit.t, origin: "local" }, { ...q, language: "en" }, {}));
assert.throws(() => reviewedCollection({ version: 1, permission: "unknown" }));
const fake = {
  t: track({ artist: "Test", title: "Very Happy", genre: "Metal" }),
  origin: "provider",
  tags: [],
  term: "pop",
};
assert(!run(q, [fake]).some((x) => x.t.artist === "Test"));
assert.equal(run({ ...q, count: 100, language: "mr" }).length, 1);
const liked = starters()
  .filter((x) => x.tags.includes("Happy"))
  .at(-1).t;
assert.equal(
  key(run({ ...q, intensity: 0 }, [], { ...state, likes: [liked] })[0].t),
  key(liked),
);
const j = interpret("10 calm then energetic");
const groups = generate(j, state);
assert.deepEqual(
  groups.map((g) => g.amount),
  [5, 5],
);
const old = refine(groups);
old[1].locked = true;
const changed = refine(
  groups.map((g) => ({ ...g, rows: g.rows.filter((x) => !old.includes(x)) })),
  old,
  (x) => x.index === 0,
);
assert.equal(changed[1], old[1]);
assert.notEqual(changed[0], old[0]);
assert.deepEqual(changed.slice(5), old.slice(5));
const signal = new AbortController().signal;
const privateQ = {
  ...interpret("happy songs for my friend Xenia at 555-1234"),
  external: true,
  community: true,
};
assert.deepEqual(terms(privateQ, []), ["pop"]);
let calls = 0;
const sparse = await retrieve(privateQ, [hit.t], {}, signal, {
  search: async () => {
    throw Error();
  },
  community: async () => [],
  request: async () => {
    calls++;
    return { recommend: false };
  },
});
assert.equal(calls, 1);
assert.equal(sparse.rows.length, 0);
assert(sparse.errors.length);
const aborted = new AbortController();
aborted.abort();
await assert.rejects(
  retrieve(privateQ, [], {}, aborted.signal, { search: async () => [] }),
);
for (const n of [10, 30, 50, 100]) {
  let count = 0;
  const samples = [];
  for (let i = 0; i < 6; i++) {
    const started = performance.now();
    const r = { ...privateQ, count: n, community: false };
    const results = await retrieve(r, [], {}, signal, {
      search: async (term) => {
        count++;
        assert.equal(term, "pop");
        return Array.from({ length: 100 }, (_, i) =>
          track({
            title: "Synthetic " + i,
            artist: "Artist " + (i % 20),
            genre: "Pop",
          }),
        );
      },
    });
    const rows = run(r, results.rows.concat(results.rows));
    samples.push(performance.now() - started);
    assert.equal(new Set(rows.map((x) => key(x.t))).size, n);
  }
  assert.equal(count, 6);
  console.log(
    n,
    "songs median ms",
    samples
      .slice(1)
      .sort((a, b) => a - b)[2]
      .toFixed(2),
    "requests per run",
    count / 6,
  );
}
for (const file of ["mood.js", "mood-starters.js", "studio.js", "sw.js"])
  assert(
    !/private-data|historical\.mjs|firestore-backup|normalized-catalog/.test(
      readFileSync(file, "utf8"),
    ),
  );
console.log(
  "PASS synthetic intent corpus, metadata, ranking, journey, sparse fallback, isolation, cancellation and request budgets",
);

const seed = track({ artist: "Ambiguous", title: "Same name", genre: "Pop" });
const other = track({ artist: "Different", title: "Same name", genre: "Pop" });
const versioned = track({
  artist: "Ambiguous",
  title: "Same name",
  recordingVersion: "remix",
});
const seedRun = refine(
  generate(interpret('songs similar to "Ambiguous"'), state, [
    seed,
    other,
    versioned,
  ]),
);
assert.equal(seedRun.length, 3);
assert.equal(new Set(seedRun.map((x) => key(x.t))).size, 3);
const strict = interpret("Happy without remixes");
assert.deepEqual(strict.versions, ["remix"]);
assert(!accepts({ t: versioned }, strict, {}));
assert(!accepts({ t: seed }, interpret("Happy without song Same name"), {}));
const tagged = {
  t: track({ title: "Example", artist: "Example credit", language: "hi" }),
  origin: "community",
  tags: ["Happy"],
};
assert(accepts(tagged, interpret("Hindi happy music"), {}));
assert(
  !accepts(
    { ...tagged, origin: "provider" },
    interpret("Hindi happy music"),
    {},
  ),
);
assert.deepEqual(terms({ ...q, artists: ["private-name-1234"] }, []), ["pop"]);
assert.throws(() => generate({ ...q, count: 101 }, state));
assert.throws(() => generate({ ...q, stages: ["Happy"] }, state));
console.log(
  "PASS ambiguous credits, versions, explicit song rejection, language sources, unsupported lengths and private reference isolation",
);
