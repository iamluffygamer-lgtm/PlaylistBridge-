import assert from "node:assert/strict";
import {
  publication,
  contribution,
  issue,
  transition,
} from "../netlify/lib/publishing.mjs";
const input = {
  kind: "folder",
  name: "Mix",
  visibility: "unlisted",
  playlists: [{ name: "A", songs: ["Song"] }],
};
const current = { ...publication(input), state: "active", revision: 1 };
const { token, id, digest } = issue();
assert.notEqual(id, issue().id);
assert.throws(() => publication({ ...input, description: "private" }));
assert.throws(() =>
  publication({ ...input, playlists: [{ name: "A", songs: ["ok", 3] }] }),
);
assert.throws(() => transition(current, digest, id, 1, null));
assert.throws(() => transition(current, digest, token, 2, null));
const changed = transition(current, digest, token, 1, {
  ...input,
  visibility: "public",
});
assert.equal(changed.visibility, "public");
const revoked = transition(changed, digest, token, 2, null);
assert.equal(revoked.state, "revoked");
assert.throws(() => transition(revoked, digest, token, 3, input));
const c = contribution({
  apple: "123",
  category: "Sad",
  confidence: 0.8,
  version: 1,
});
for (const field of ["history", "playlist", "notes", "taste", "description"])
  assert.throws(() => contribution({ ...c, [field]: "private" }));
console.log(
  "PASS publishing validation, capability checks, revision, revoke and contributions",
);
const { reserve } = await import("../netlify/lib/publishing.mjs");
const buckets = new Map();
const transaction = (f) =>
  f({ read: (k) => buckets.get(k), set: (k, v) => buckets.set(k, v) });
assert.equal(await reserve(transaction, digest, 0, 1), true);
assert.equal(await reserve(transaction, digest, 1, 1), false);
assert.equal(await reserve(transaction, digest, 60000, 1), true);
console.log("PASS rate bucket contract with in-memory adapter");
const { proposal, withdrawalReceipt } =
  await import("../netlify/lib/contribution-contract.mjs");
const entries = [c, { ...c, apple: "987" }];
const draft = { consent: true, version: 1, associations: entries };
assert.equal(
  proposal(draft).fingerprint,
  proposal({ ...draft, associations: [entries[1], c, c] }).fingerprint,
);
assert.throws(() => proposal({ ...draft, consent: false }));
assert.throws(() => proposal({ ...draft, title: "private" }));
assert.throws(() => proposal({ ...draft, associations: Array(101).fill(c) }));
const receipt = withdrawalReceipt(draft);
assert(
  !JSON.stringify(receipt.serverRecord).includes(
    receipt.privateReceipt.withdrawalToken,
  ),
);
console.log(
  "PASS bounded consent contract, order-independent fingerprint and separated withdrawal token",
);
