# Session transport contract

## Browser

session-transport.js exposes transport(messages, send). It returns an asynchronous operation accepting room ID, operation, capability, body, optional next secret, idempotency key, expected revision, cancellation signal and the current authorized view. The default sender uses existing same-origin POST routes. Creation, join, administration, queue operations, ballots, cues, leave and close use the same authorization contract as Phase 2.5.

A state read can reconnect without a base or check an existing revision. Concurrent identical reads for the same room, token, revision and abort signal share one pending promise. Nothing survives settlement. No mutation is retried automatically. On uncertain outcomes the page marks the view stale and reads again. A page generation and AbortController invalidate obsolete requests. The controller rejects lower revisions. Only server responses change the room view.

## Scheduling

Automatic checks start at 90 seconds. After two and four unchanged checks the gap doubles, then quadruples. Six unchanged checks, ten minutes without interaction, paused activity or a zero poll hint leave manual refresh available. A very quiet untouched tab can stop before six checks. Errors back off by up to eight times the current interval. Hidden pages suspend timers. Reconnection or returning to a visible live room triggers an authorized check. Leaving the interface cancels the timer and request. Closed rooms have no automatic checks. An independent expiry timer removes the view.

Where Web Locks exists, an overlapping automatic timer for the same room yields to the active tab. The skipped tab reschedules. No room contents, authorization decisions or secrets are broadcast. This reduces collisions only. Two out-of-phase active tabs may still poll independently. Manual refresh bypasses the lock.

## Wire version 2

Clients request X-Session-Wire 2. The existing full JSON projection remains available without this header. Small unchanged responses carry current revision, server time, expiry and poll advice. No HTTP status code is treated as proof of zero storage work.

A single intervening vote sends the item number, vote count and requester’s vote state. A single cue change sends the current cue. Patches also bind the next revision, membership ordinal and expiry. The client validates continuity and restores deterministic vote ordering. Other changes or gaps get a full projection. A failed patch or inconsistent page triggers an authorized full read using the older representation. Permission failures propagate without retry.

session-wire.js represents queue rows as ordered tuples of item ID, title, artist, contributor, version, ISRC, pending bit, vote count and caller vote bit. Selected history is append-only. X-Session-Played advertises the local prefix length. New rows are paged in blocks of 25. The initial connection can fetch multiple pages. Each page requires fresh authorization and matching revision. A changed revision discards the partial result. Matching membership, lifetime and a newer revision are required for prefix reuse.

Large negotiated responses use gzip level 3 when explicitly accepted and the JSON exceeds 900 JS string units. All private responses retain no-store. The loopback fixture decodes the Netlify binary response envelope. Hosted compression behavior still needs staging verification.

## Server seam

session-store.mjs calls the existing room transition with a fresh room value, trusted clock, admit and save callbacks. It owns transaction retries, the daily budget write and size limit. Read-only operations use a read-only transaction. Local same-room mutations queue through a promise chain. Other instances still compete through Firestore. The handler retains capability verification, idempotency, settings, queue, battle and recap projections. A future transport needs equivalent atomicity and a revocation check on every operation and delivery. No second backend is installed.
