import assert from "node:assert/strict";
import { eligible, matches, ranked, radioCandidates } from "../community.js";
import { publication } from "../netlify/lib/publishing.mjs";
const details = {
  version: 1,
  creator: "Sun",
  mood: ["Calm"],
  genre: ["Jazz"],
  language: ["Hindi"],
  activity: ["Coding"],
};
const input = {
  name: "Moon",
  details,
  visibility: "public",
  kind: "playlist",
  playlists: [{ name: "Night", songs: ["One"] }],
};
const rows = Array.from({ length: 16 }, (_, i) => ({
  ...publication(input),
  id: "id" + i,
  state: "active",
  listed: true,
  trackCount: 1,
  createdAt: i,
  updatedAt: 30 - i,
}));
const m = rows[0];
for (const patch of [
  { state: "deleted" },
  { state: "revoked" },
  { visibility: "private" },
  { visibility: "unlisted" },
  { listed: undefined },
])
  assert(!eligible({ ...m, ...patch }));
for (const patch of [
  { creator: "<img>" },
  { version: 2 },
  { history: [] },
  { genre: ["Unknown"] },
  { language: ["Hindi", "Hindi"] },
])
  assert.throws(() =>
    publication({ ...input, details: { ...details, ...patch } }),
  );
assert(
  matches(m, {
    kind: "playlist",
    min: 1,
    max: 1,
    search: "sun",
    language: "Hindi",
    genre: "Jazz",
    activity: "Coding",
  }),
);
assert(!matches(m, { max: "0" }));
assert(!matches(m, { date: "updatedAt", since: "2024-01-01" }));
for (const view of ["Weekly", "Hidden Gems", "Selections"]) {
  const r = ranked(rows, view, 0);
  assert.deepEqual(r, ranked([...rows].reverse(), view, 0));
  if (view !== "Selections")
    assert.notDeepEqual(r, ranked(rows, view, 604800000));
}
assert.equal(ranked([m, m], "Recent").length, 1);
assert.equal(ranked(rows, "Updated")[0].m.id, m.id);
assert.equal(ranked(rows, "For you", 0, []).length, 0);
assert.equal(ranked(rows, "For you", 0, ["Jazz"]).length, 16);
assert.equal(ranked(rows, "Related", 0, ["Jazz"], m).length, 15);
const song = { artist: "New", title: "Song", language: "hi" };
assert.deepEqual(
  radioCandidates(
    [song, song, { ...song, language: "", title: "Other" }],
    ["One"],
    "Explore",
    "hi",
  ),
  [song],
);
console.log(
  "PASS community eligibility, contract, filters, rotations, personal, related and radio",
);
