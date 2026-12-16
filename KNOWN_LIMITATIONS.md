# Known limitations

## Release blockers

- Only disposable Firestore and browser fixtures were used. Netlify CLI routing, edge headers, production-like IAM, TTL execution, composite index builds, monitoring and billing have not been verified in staging. Production is hard-disabled for new sharing.
- The proposed Firestore rules make legacy writes read-only. Do not deploy them while the old production UI still expects direct publication, Community writes and counter increments. Existing production integration has not been altered remotely.
- Keyless lookup depends on third-party Invidious uptime and YouTube page structure. Verify live availability, embedding and provider permissions before release.
- Same-origin scripts can access local keys. Management backups are unencrypted and bound to the site origin. No administrator reset or account recovery exists. Reports have no moderation dashboard.

## Operational limits

- Old tabs can block upgrades. Reopen stale detail screens after cross-tab edits. Music Replace clears trash and music stores while retaining management keys. Full personal-data erasure includes keys. The backup size cap remains 32 MiB.
- Libraries and export selections still load in memory. Overview search and Community title, category and count filters operate on loaded pages. Load more to expand results. Publication flattens selected folders. Duration is optional and user-supplied. Unique counts compare normalized labels.
- Provider-only tracks require original labels. Cloud covers use palette and typography only. Counts reflect raw events. Previously exported, cached or copied music cannot be recalled.
- Management verification is sequential and shares a 45-per-minute limit. Large sets may require another visit after throttling. Check verified counts before backing up. A private file can contain at most 100 keys on import. Pending creation recovery is limited to 47 hours.
- Hot budget and engagement documents can contend. The 20-operation concurrency guard is per instance. The cross-instance limiter uses Firestore transactions. Global edge concurrency and cost protection require configuration.
- Browser checks used desktop Chromium including a 375-pixel viewport, a player double and a simulated provider. Custom folder upload and Smart Shuffle were exercised. Native device share, physical QR scanning, Firefox, Safari, installed mobile PWA and live playback remain unverified.

## Phase 1.4

This implementation is a capped operator-driven pilot. See [cost ceilings](GRAPH_COST_ESTIMATION.md) and [evaluation](RECOMMENDATION_EVALUATION.md). Credit-level artist nodes fragment catalogs. Graph edges are sampled, categories use repeat-label thresholds and generic fallback, and sparse reliability can exclude most songs. Private stale documents need cleanup. Small variations and copied sets are suppressed, but coordinated fake curation can still influence results. Playlist analysis covers at most four seeds. No universal coherence score, exhaustive search or automated continuous radio is provided.
