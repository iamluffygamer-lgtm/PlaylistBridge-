import assert from "node:assert/strict";
import { track } from "../music.js";
import { classify } from "../classification.js";
import { associations } from "../contributions.js";
import { candidates } from "../providers.js";
for (const [title, expected] of Object.entries({
  "Sad Songs": "Sad",
  "Dukh Bhare Gaane": "Sad",
  "Missing Her": "Longing",
  "Gym Beast Mode": "Workout",
  "Coding Music": "Coding Focus",
  "Exam Lock In": "Focus Studying",
  "Pyaar Wale Gaane": "Romantic",
  "Old Bollywood": "Nostalgia",
  "3 AM Thoughts": "Late Night",
  "Not Sad Anymore": "",
  "उदास नाही": "",
  प्यार: "Romantic",
  अभ्यास: "Studying",
  "playlist 5": "",
}))
  assert.equal(
    classify(title)
      .labels.map((x) => x.category)
      .join(" "),
    expected,
    title,
  );
const a = track({ title: "Song", artist: "A", apple: "12" });
assert.equal(track({ ...a, title: " song " }).canonicalId, a.canonicalId);
assert.notEqual(track(a).id, a.id);
for (const recordingVersion of [
  "live",
  "cover",
  "instrumental",
  "remix",
  "slowed",
])
  assert.notEqual(track({ ...a, recordingVersion }).canonicalId, a.canonicalId);
const list = { title: "sad secret", description: "private", tracks: [a] };
assert.deepEqual(associations(list, {}), []);
assert.deepEqual(associations(list, { contribute: true }), [
  { apple: "12", category: "Sad", confidence: 0.8, version: 1 },
]);
let n = 0;
const search = candidates([
  { name: "down", search: () => Promise.reject() },
  {
    name: "ok",
    ttl: 1000,
    search: () => {
      n++;
      return [a, a];
    },
  },
]);
const c = new AbortController();
for (let i = 0; i < 2; i++)
  assert.equal((await search("test", c.signal)).length, 1);
assert.equal(n, 1);
c.abort();
await assert.rejects(search("test", c.signal));
console.log(
  "PASS identity, classification, consent boundaries, fallback, cache and cancellation",
);
const timed = candidates([
  { name: "slow", timeout: 5, search: () => new Promise(() => {}) },
  { name: "ok", search: () => [a] },
]);
const timer = setTimeout(() => assert.fail("Provider timeout failed"), 500);
assert.equal((await timed("song", new AbortController().signal)).length, 1);
clearTimeout(timer);
assert.deepEqual(associations(list, { contribute: true, private: true }), []);
console.log("PASS timeout fallback and private session exclusion");
