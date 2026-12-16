# PlaylistBridge 3.0 Phase 1.2

**Local emulator verification complete. Production remains disabled.** Work started from 93514f5 on v3. No push, production deployment, live Firestore writes, rule changes, real service credentials or authentication were used.

## What changed

- My Library publishes explicit playlist, folder and selected collection snapshots. The preview separates public fields from private notes, offers public and unlisted visibility, and shows the actual selected track text. Multiple folders flatten into ordered membership.
- My Shares verifies ownership, reports snapshot changes, preserves URLs across updates, and supports key rotation, separate private transfer, revocation and deletion. Lost create responses can be recovered without duplicate publication.
- /p/ and /f/ serve escaped HTML with canonical and Open Graph metadata. Recipients can page through collections, open playlists on demand, play, shuffle, import, duplicate, export, report or reshare. Copy, native sharing, WhatsApp, offline QR generation and downloadable typography cards use only public information.
- Community adds public playlists and collections with recent and raw-open sorting, loaded-page title/category search, count filters and pagination. Legacy links and the existing production browser flow remain distinct. See [the architecture audit](SHARING_ARCHITECTURE.md).
- The local editor, folder ordering, artwork, likes, discovery, Smart Extend, Smart Shuffle, local history, privacy controls, portable v1/v2 imports, SEO entry points and PWA remain available. The earlier background player and unofficial video lookup were removed. New lookups require server configuration.
- The [API](API_REFERENCE.md) covers status, create, legacy and current reads, paginated summaries, individual parts, verify, PATCH, rotate-token, revoke, DELETE, engagement, report and two discovery endpoints. Production intelligence ingestion is absent.

## Data and security

IndexedDB 4 adds shareKeys. The version 3 upgrade does not rerun folder migration. Ordinary backups exclude keys. Music Replace preserves them. [Management backups](MANAGEMENT_CAPABILITIES.md) are explicitly selected, separate, origin-bound and unencrypted.

[Firestore schema 1](FIREBASE_SCHEMA.md) stores bounded metadata and playlist parts, separate digest records, aggregate counts, operation receipts, budgets, reports, audit events and transactional rate buckets. A browser-generated 256-bit capability is saved before sending. The server issues a separate 192-bit random ID, stores a digest, checks revisions and performs atomic writes. Only approved public content is discoverable. Public parts require revalidation and inactive shares reject reads. [Security review](FIREBASE_SECURITY.md) details the trust boundary and legacy rule incompatibility.

Use [isolated configuration](FIREBASE_STAGING_SETUP.md) for the emulator or a dedicated staging project. PB_CLOUD and PB_PUBLISH default off. An exact origin, isolated project, rate secret and either the loopback emulator or a matching staging identity are required. YOUTUBE_API_KEY is separate. No environment secret is copied by the static build.

## Actual tests

All seven pre-existing suites passed before edits. The final combined run of nine suites exited successfully. Tests used local Chromium, Python Playwright, Node 26, the Firebase Admin SDK and Firestore emulator 1.22.0. The browser integration used a local HTTP adapter to invoke the actual functions, with two independent browser profiles.

| Suite | Verified result |
|---|---|
| tests/browser.py | Passed paste, no automatic writes in conversion, Spotify, like, save, editor, undo, Smart Extend, Smart Shuffle queue, backup, tab changes, invalid imports, rollback and erase |
| tests/integration.py | Passed simulated playback and private mode, legacy hydration and publish doubles, provider failure, quota rollback, scoped cache and offline reload |
| tests/foundation.py | Passed v2 and v3 upgrades, custom folder image, order and transfers, stable history and consent boundaries |
| tests/functions.mjs | Passed method, size, legacy redirect, escaped metadata, missing video key and simulated official lookup |
| tests/music.mjs | Passed identity, classification, provider timeout, cancellation, cache and privacy |
| tests/publishing.mjs | Passed contracts, consent bounds, order-independent fingerprint and separate withdrawal receipt |
| tests/firestore.py | Passed anonymous rules checks for public, unlisted and revoked reads, denial of manager reads, unrestricted listing, deletion, counter edits and protected writes |
| tests/cloud.mjs | Passed real Admin transactions, public/hidden discovery, pagination, conditional revalidation, actual generated HTML, invalid input, origin checks, missing/wrong keys, rotation, stale revisions, replay, revocation, deletion, storage and distributed bucket limits |
| tests/sharing.py | Passed local creation through publish, two interrupted success responses followed by same-ID retry, folder privacy, QR and card rendering, recipient import, key restore, rotation, change detection, same-link update, Community, revoke, delete and visible mobile playback handoff using a player double |

The static build prepared 58 public assets. Changed JavaScript passed syntax checks. No live provider or production load tests ran.

## Performance and cost

One local emulator sample of 50 playlists with 2,500 synthetic tracks took 25.8 ms to publish, 7.1 ms to read metadata and 8.7 ms to fetch one part. The last Chromium 10,000-track synthetic storage sample took 12.5 ms to write, 6.3 ms to read and 61.9 ms to encode and validate. These are single observations without production latency or contention.

A one-playlist publish costs an estimated three logical reads and seven writes before retries or follow-up views. [Cost estimates](COST_ESTIMATION.md) include daily volumes and large reads. No currency estimate or free-tier assumption was made.

## Release gates and follow-up

Read [provider safeguards](METADATA_PROVIDER_REVIEW.md), [known limitations](KNOWN_LIMITATIONS.md), [deployment checklist](DEPLOYMENT_CHECKLIST.md) and [rollback](ROLLBACK_PLAN.md). Staging credentials, actual Netlify routing and trusted headers, IAM, TTL, indexes, abuse controls, sustained concurrency, live YouTube playback and licensing, device and browser coverage and legacy writer cutover remain open. Provider artwork is excluded. Duration is optional user input. Physical QR scanning and native share targets remain unverified.

Phase 1.3 can build on the dormant [consent and withdrawal contracts](PRIVACY_DATA_FLOW.md). It still needs eligibility checks, server consent enforcement, deduplication storage, withdrawal processing, moderation and approved retention. No knowledge graph or recommendation aggregation was added.

## Inventory

Created `.env.example`, `.gitignore`, `API_REFERENCE.md`, `COST_ESTIMATION.md`, `DEPLOYMENT_CHECKLIST.md`, `FIREBASE_SCHEMA.md`, `FIREBASE_SECURITY.md`, `FIREBASE_STAGING_SETUP.md`, `KNOWN_LIMITATIONS.md`, `MANAGEMENT_CAPABILITIES.md`, `METADATA_PROVIDER_REVIEW.md`, `PHASE_1_2_UPGRADE_REPORT.md`, `PRIVACY_DATA_FLOW.md`, `ROLLBACK_PLAN.md`, `SHARING_ARCHITECTURE.md`, `community-cloud.js`, `landing.js`, `netlify/functions/cloud.mjs`, `netlify/lib/cloud.mjs`, `netlify/lib/contribution-contract.mjs`, `netlify/lib/environment.mjs`, `netlify/lib/landing.mjs`, `package-lock.json`, `package.json`, `qr.mjs`, `scripts/build.mjs`, `sharing-client.js`, `sharing.css`, `sharing.js`, `tests/cloud.mjs`, `tests/local-api.mjs`, `tests/sharing.py`.

Modified `DESIGN.md`, `FIREBASE_READINESS.md`, `MIGRATION_GUIDE.md`, `MUSIC_DATA_CONTRACT.md`, `README.md`, `_redirects`, `community.html`, `firestore.indexes.proposed.json`, `firestore.proposed.rules`, `folder-view.js`, `index.html`, `library.js`, `music.js`, `netlify.toml`, `netlify/functions/share.js`, `netlify/functions/ytsearch.js`, `netlify/lib/publishing.mjs`, `os.js`, `player.js`, `portable.js`, `privacy.html`, `script.js`, `share-system.js`, `storage.js`, `style.css`, `sw.js`, `tests/browser.py`, `tests/firestore.py`, `tests/foundation.py`, `tests/functions.mjs`, `tests/integration.py`, `tests/publishing.mjs`.
