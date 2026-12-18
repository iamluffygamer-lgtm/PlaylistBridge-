import assert from "node:assert/strict";
import {
  validate,
  project,
  encode,
  decode,
  parse,
  compare,
  common,
  mix,
  limit,
  signature,
} from "../match.js";
import { analyze } from "../dna.js";
import { key } from "../music.js";
const make = (prefix, n = 5) => ({
  v: 1,
  period: "library",
  artists: Array.from({ length: Math.min(n, 12) }, (_, i) => prefix + i),
  songs: Array.from({ length: n }, (_, i) => ({
    title: prefix + i,
    artist: prefix + (i % 12),
  })),
});
const a = make("A"),
  b = make("B");
assert.equal(compare(a, a).score, 100);
assert.equal(compare(a, b).score, 0);
assert.equal(compare(a, { ...a, period: "30" }).score, null);
assert.equal(compare(a, make("A", 1)).score, null);
assert.equal(
  compare(a, { v: 1, period: "library", artists: a.artists }).score,
  null,
);
const partial = make("A", 3);
assert.equal(compare(a, partial).score, 60);
assert.deepEqual(compare(a, partial), compare(partial, a));
assert.deepEqual(compare(a, b), compare(a, b));
const variant = make("A");
variant.songs[0].recordingVersion = "live";
variant.songs[1].title = "a1";
assert.equal(common([a, variant], "songs").length, 4);
assert.equal(signature(a), signature({ ...a, songs: [...a.songs].reverse() }));
assert.deepEqual(decode(encode(a)), a);
const bytes = (x) => new TextEncoder().encode(JSON.stringify(x));
assert.deepEqual(parse(bytes(a)), a);
const boundary = new Uint8Array(limit).fill(32);
boundary.set(bytes(a));
assert.deepEqual(parse(boundary), a);
for (const p of [
  null,
  {},
  { ...a, v: 2 },
  { ...a, raw: [] },
  { ...a, confidence: 1 },
  { ...a, count: 100000 },
  { ...a, artists: ["a", "Ａ"] },
  { ...a, songs: [...a.songs, ...a.songs] },
  { ...a, songs: [{ ...a.songs[0], url: "https://example.org" }] },
  { ...a, genres: [["rock", 0.4]] },
  { ...a, languages: [["en", NaN]] },
  { ...a, behavior: [0, 1, 1] },
  JSON.parse('{"__proto__":{},"v":1,"period":"selected","artists":["x"]}'),
  ...[
    "<img onerror=x>",
    "\uD800",
    "https://evil.com",
    "user@example.com",
    "127.0.0.1",
    "constructor",
    "\u202Ehi",
  ].map((s) => ({ ...a, artists: [s] })),
])
  assert.throws(() => validate(p));
for (const h of [
  "#match2=x",
  "#match1=@@",
  "#match1=" + "x".repeat(1800),
  "#match1=_w",
])
  assert.throws(() => decode(h));
assert.throws(() => parse(new Uint8Array(limit + 1)));
const history = a.songs.map((t, i) => ({
  id: String(i),
  track: { ...t, language: "en" },
  seconds: 15,
  time: Date.now() - i * 10,
  private: i === 0,
}));
const stats = analyze({ history }).current;
assert.deepEqual(project("30", { languages: true }, [], stats), {
  v: 1,
  period: "30",
  languages: [["en", 1]],
});
const full = project(
  "30",
  {
    languages: true,
    artists: true,
    songs: true,
    palette: true,
    behavior: true,
  },
  [],
  stats,
);
assert.equal(full.songs.length, 4);
assert(!JSON.stringify(full).includes("A0"));
assert.deepEqual(decode(encode(full)), full);
const group = ["A", "B", "C", "D", "E"].map((x) => make(x, 20));
const balanced = mix(group, [], {}, { size: 10 });
assert.equal(new Set(balanced.map(key)).size, 10);
assert.equal(new Set(balanced.map((x) => x.artist)).size, 10);
for (const p of group)
  assert.equal(balanced.filter((x) => p.artists.includes(x.artist)).length, 2);
assert.equal(mix([a, b], [], {}, { mode: "Common Ground" }).length, 0);
const swap = mix(
  [a],
  a.songs.slice(0, 2),
  { hidden: ["a2"], disliked: [key(a.songs[3])] },
  { mode: "Taste Swap" },
);
assert.deepEqual(
  swap.map((x) => x.title),
  ["A4"],
);
const max = group[0],
  h = encode(max);
function bench(name, n, f) {
  const start = performance.now();
  for (let i = 0; i < n; i++) f();
  console.log(name, ((performance.now() - start) / n).toFixed(3), "ms");
}
bench("encode", 500, () => encode(max));
bench("decode", 500, () => decode(h));
bench("32 KiB parse", 500, () => parse(boundary));
bench("pair", 1000, () => compare(a, b));
bench("group ten pairs", 100, () =>
  group.forEach((p, i) => group.slice(i + 1).forEach((q) => compare(p, q))),
);
bench("group mix", 20, () => mix(group, [], {}));
console.log("PASS Music Match");
const detailed = {
  ...a,
  period: "30",
  genres: [
    ["Folk", 0.75],
    ["Jazz", 0.25],
  ],
  behavior: [0, 0.5, 1],
};
const different = {
  ...detailed,
  genres: [
    ["Folk", 0.25],
    ["Jazz", 0.75],
  ],
  behavior: [1, 0.5, 0],
};
assert.equal(compare(detailed, different).score, 83);
assert.deepEqual(compare(detailed, different), compare(different, detailed));
assert.equal(
  compare(
    { ...detailed, palette: [0, 20, 40] },
    { ...different, palette: [90, 120, 180] },
  ).score,
  83,
);
const locked = mix(
  [a, b],
  [],
  {},
  { locks: [a.songs[0]], blocked: [key(a.songs[1])], offset: 1 },
);
assert.equal(key(locked[0]), key(a.songs[0]));
assert(!locked.some((t) => key(t) === key(a.songs[1])));
assert.equal(
  mix([a, variant], [], {}, { mode: "Shared recordings" }).length,
  4,
);
assert.equal(mix([a], [], {}, { language: "unknown" }).length, 0);
