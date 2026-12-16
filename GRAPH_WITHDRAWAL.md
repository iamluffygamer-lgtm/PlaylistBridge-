# Withdrawal and corrections

A withdrawal changes receipt and observation state and increments one of four Phase 1.3 fences atomically. Repeating it does not decrement again. Edits also invalidate the old revision. An unprocessed row never contributes. Expiry is enforced at query time through the earliest included deadline or one day from generation, whichever comes first.

A read-only transaction checks all fences and the aggregation epoch alongside the manifest and neighborhood reads. A mismatch returns stale with no rows. A running Phase 1.3 rebuild returns rebuilding. The worker checks again before each checkpoint and publication. A raced generation cannot publish over a correction. The next refresh reconstructs both graphs from surviving rows. No negative edge deltas are required.

This deliberately suspends the whole snapshot until refresh. Already delivered responses, open views and user-saved playlists cannot be recalled. Superseded content stays private and requires a retention policy and cleanup. Canonical records can outlive the supporting observation. New unprocessed submissions wait for a later refresh. Administrative catalog corrections require invalidation and rebuild before re-enabling reads.
