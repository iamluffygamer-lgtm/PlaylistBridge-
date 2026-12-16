# Firebase readiness

## Current boundary

index.html and community.html retain the existing browser Firebase project configuration. share-system.js reads legacy IDs and writes confirmed public links using a deterministic truncated digest. The Community flow remains separate. netlify/functions/share.js serves public metadata and redirects. Legacy hashes are discoverable and provide no management authority. The existing per-instance guard in netlify/lib/guard.mjs cannot coordinate distributed traffic. No production rules were inspected or deployed.

## Proposed trusted service

netlify/lib/publishing.mjs has no public handler. For a future service, bound request bytes before parsing, enforce POST, validate every payload field with publication and require a separate user confirmation. Persist an active revision 1 sharedCollections document and a private shareManagers digest atomically using create-only semantics. Generate a fresh 192-bit random ID and separate 256-bit bearer token with issue(). Return the token once over HTTPS. Keep it out of URLs, analytics, public documents and backups. Losing it means losing anonymous management access.

For updates or revocation, accept a bearer header and expected revision, read both documents inside a transaction and replace the entire collection document with transition's result plus server timestamps. Null input revokes and removes content. Remove the manager on revocation. Never merge the tombstone with retained payload fields. Serve unlisted active records only through the trusted exact-ID path with no-store and noindex. Public listings require visibility public, state active, descending updatedAt and a limit of 25. Keep legacy routes separate.

Use reserve with an adapter over transactional read and set operations. Derive a rotating HMAC bucket key server-side from trusted edge address and action. Apply independent aggregate quotas, request size limits and edge throttling before Firestore. Reject failures closed. Configure expiration for rateBuckets.expiresAt. The contract test uses a memory adapter. A distributed adapter and abuse monitoring are pending.

A future opt-in handler must validate each contribution, verify permitted provider evidence, deduplicate votes and cap repeated influence. Resolve opaque canonicalSongs IDs server-side. Aggregate versioned category counts into moodScores after minimum support and moderation checks. Keep songEdges, raw contributions and management secrets private. No ingestion endpoint, graph or administrator interface is enabled.

## Configuration and verification

Use an isolated project, least-privilege service identity in the server environment, restricted public client keys, separate HMAC secret, quotas and monitoring. Review firestore.proposed.rules and firestore.indexes.proposed.json in staging. Legacy rules retain limited direct writes and cannot validate every array element. Retire those writes only after migrating the legacy UI. The future collections default to denied. Verify index builds and query plans in staging.

Run python tests/firestore.py with a cached emulator JAR under ~/.cache/firebase/emulators and JAVA pointing to a compatible Java executable. The test starts a demo project on a loopback port, seeds disposable records, exercises unauthenticated REST access and stops the process. No live project is required.
