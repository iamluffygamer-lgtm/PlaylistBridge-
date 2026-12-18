# Proposed temporary Firestore schema

| Path | Fields and lifecycle |
| --- | --- |
| temporarySessions/{uuid} | room contains bounded serialized JSON. expiresAt is a Firestore timestamp for cleanup. |
| sessionBudgets/{UTC day number} | count of accepted creations, projected usage, remaining capacity, active expiry estimates, slowdown flag and expiresAt two days after the latest update |
| rateBuckets/{key-window} | Existing HMAC-derived minute counter and short expiry |

The room contains settings, creation-derived expiry, current revision, invitation digests, active member records, retired participant digests, queue, current selection, prior selections, cues, entries, operation fingerprints and counters. Member records include a room-local ordinal, nickname, key digest and per-minute counters. Internal records never go directly to browsers. The view projects vote counts and the requesting seat’s vote status.

A transaction reads one room, checks expiry and authority, validates preconditions and writes the whole next version once. Creation also reads and writes a daily budget counter atomically. Throttling occurs in separate transactions so invalid requests can consume rate allowance without modifying the room. The 512 KiB serialized ceiling bounds growth. A hot document can cause contention, particularly during simultaneous votes. Transactions have five attempts for room operations. A rejected transaction exposes no partial queue change.

firestore.proposed.rules denies client reads and writes to both new namespaces. firestore.indexes.proposed.json exempts the serialized field, proposes TTL for both expiry fields and retains an ascending room expiry index for cleanup. No composite index is needed. TTL timing never authorizes access. The emulator cleanup script reads at most 50 expired documents and uses update-time preconditions on deletes. Run again for additional batches. Neither TTL nor a scheduled cleanup job is active in production.
