# PlaylistBridge 3.0 Phase 1.1

Local verification completed on v3 from 4abeee4. No push, deployment, production Firestore changes, account system or automatic library upload occurred.

## Implementation

- [Folders](FOLDER_ARCHITECTURE.md) support covers, descriptions, empty folders, ordered membership, search, sorting, duplicate, bulk moves, two deletion choices and individual transfer. Their UUIDs separate identity from display names.
- [Migration](MIGRATION_GUIDE.md) upgrades IndexedDB 2 to 3, adding folders while retaining the six original stores. New history references playlist IDs. Legacy name-only history stays unresolved. A seeded two-playlist database migrated to one ordered folder with both tracks and its legacy history retained. Membership, rename, export and reimport checks passed.
- [Portable schema](DESIGN.md) version 2 carries IDs and folder references. The importer reads version 1, previews conflicts, supports merge or full replacement and uses guarded transactions.
- [Music metadata](MUSIC_DATA_CONTRACT.md), provider coordination, editor filtering, history resolution, privacy controls and folder views are separate native modules. Library navigation and persistence coordination remain in library.js. The existing local ranking model and iTunes source remain active.
- [Classification](CLASSIFICATION_ENGINE.md) and opt-in contributions run locally. No ingestion is connected. [Firebase readiness](FIREBASE_READINESS.md) covers proposed indexes, rules, anonymous management tokens, validation, rate buckets and remaining infrastructure.
- The original paste workflow, custom playlists, artwork, likes, playback, Smart Extend, Smart Shuffle, history, transfer, privacy, public sharing, SEO pages and PWA remain in place. No runtime dependencies were added.

## Verification

The original browser, integration and function suites passed before implementation. A subsequent editor extraction left a stale comparison variable that disabled reordering. The regression test caught it and the corrected full run passed. The final run used Node 26.12, Python 3.15, Playwright with cached headless Chromium on macOS and Firestore emulator 1.22.0.

| Suite | Observed result |
|---|---|
| tests/browser.py | Passed paste, Spotify links, no automatic writes in the conversion fixture, likes, artwork selection, reorder, undo/redo, mobile editor, Smart Extend, backup, fresh-profile restore, cross-tab, trash, invalid imports, rollback and erase |
| tests/integration.py | Passed Listen Again, simulated playback and private mode, provider failure, public hydration and confirmed publish doubles, conflicts, simulated quota failure, scoped service worker activation and offline reload |
| tests/functions.mjs | Passed request limits, metadata validation, escaping, old redirect and rate guard |
| tests/foundation.py | Passed real local v2 upgrade, folder operations and transfer, stable history after rename, persisted consent and withdrawal, legacy playlist import, replace planning and dangling reference rejection |
| tests/music.mjs | Passed identity and recording variants, multilingual examples, negation, privacy filtering, provider timeout, failure, caching, deduplication and cancellation |
| tests/publishing.mjs | Passed shape validation, update and revoke authority, stale revisions, contribution exclusions and in-memory rate window checks |
| tests/firestore.py | Passed local emulator legacy read, invalid create rejection, active public read, denial for unlisted and revoked reads, future write denial and private collection isolation |

### Performance

One Chromium run per size, milliseconds. These are synthetic storage and transfer checks without embedded artwork. They do not measure rendering or network latency.

| Tracks | Write | Read | Encode and validate |
|---:|---:|---:|---:|
| 100 | 0.4 | 0.2 | 1.0 |
| 1,000 | 1.9 | 0.8 | 9.3 |
| 10,000 | 12.2 | 6.0 | 54.1 |

Baseline at 10,000 was 5.8, 3.3 and 26.1 ms respectively. Richer records increased time and storage. The editor retains incremental rendering and indexes track positions once per draw. The library still loads collections into memory and the backup limit remains 32 MiB.

## Security findings, limitations and blockers

- Imported names use DOM text nodes. Prototype keys, unsupported versions, unsafe artwork and invalid folder references are rejected. The player checks the embed ID before interpolation. Legacy public rules validate only part of the arrays. Server contracts are disconnected and live permissions remain unverified.
- The inherited offscreen YouTube player, lookup fallback, provider metadata retention and artwork permissions need review before release. No live playback, provider licensing, live Firebase writes, full browser matrix, custom folder image upload, Smart Shuffle interaction or SEO crawl was verified here.
- Local matching cannot disambiguate identical unlabelled recordings. Classifier transliteration is dictionary-based. An older tab can hold an upgrade open. Stale detail screens may require reopening. Full replacement clears trash. Backups are readable JSON.
- Before enabling cloud features, provision isolated staging, restricted credentials, trusted transaction adapters, edge quotas, expiration, monitoring and approved rules and indexes. Distributed enforcement, index builds, production ingestion and graph aggregation remain outside this milestone.

## File inventory

Created classification.js, contributions.js, editor.js, folder-view.js, folders.js, history.js, identity.js, privacy.js, providers.js, netlify/lib/publishing.mjs, firestore.indexes.proposed.json, tests/firestore.py, tests/foundation.py, tests/music.mjs, tests/publishing.mjs, FOLDER_ARCHITECTURE.md, MUSIC_DATA_CONTRACT.md, CLASSIFICATION_ENGINE.md, FIREBASE_READINESS.md, MIGRATION_GUIDE.md and this report.

Modified DESIGN.md, README.md, firestore.proposed.rules, library.js, music.js, player.js, portable.js, script.js, storage.js, sw.js, tests/browser.py and tests/integration.py. Existing test fixtures were updated for the new schema version, UUID validation and shell cache key.
