import assert from "node:assert/strict";
import {
  candidate,
  mappingKeys,
  resolve,
  records,
} from "../netlify/lib/catalog.mjs";
import { taxonomy, classify } from "../classification.js";
assert.equal(new Set(taxonomy.map((c) => c.id)).size, 43);
assert.equal(classify("rainy day").labels[0].category, "Rainy Day");
const raw = { title: "Song", artist: "Band", featured: ["Guest"], version: "" };
const song = candidate(raw);
assert.equal(song.alias, candidate({ ...raw, title: " song " }).alias);
for (const version of [
  "cover",
  "live",
  "acoustic",
  "remix",
  "instrumental",
  "slowed",
  "sped up",
  "remaster 2009",
  "remaster 2012",
])
  assert.notEqual(candidate({ ...raw, version }).alias, song.alias);
assert.throws(() => candidate({ ...raw, apple: "5" }));
assert.throws(() => candidate({ ...raw, artist: "" }));
const other = candidate({ ...raw, title: "Other" });
assert.notEqual(
  records(song, song.alias, 1).song.artistId,
  records(other, other.alias, 1).song.artistId,
);
const aliases = new Map();
for (const provider of ["A", "B"]) {
  const evidence = { provider, id: "12" };
  aliases.set(mappingKeys(song, evidence)[0], {
    verified: true,
    version: "",
    songId: "known",
  });
  assert.equal(resolve(song, aliases, evidence).id, "known");
}
assert.equal(resolve(song, aliases).status, "provisional");
aliases.set(song.alias, { verified: true, version: "", songId: "different" });
assert.equal(
  resolve(song, aliases, { provider: "A", id: "12" }).status,
  "conflict",
);
console.log(
  "PASS taxonomy, recording variants, artist isolation, trusted aliases and conflicts",
);
