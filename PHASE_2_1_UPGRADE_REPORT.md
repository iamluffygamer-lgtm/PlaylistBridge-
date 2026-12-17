# PlaylistBridge V3 · Phase 2.1

Local implementation and verification on v3, 17 December 2026. Production remains untouched.

## Audit and checkpoints

The clean starting commit 8cef6da restored the original interface. The earlier design work remains reachable through 0f91a2a and d6c7039. This milestone preserves the converter and existing visual system. The local Phase 2.1 commit containing this report is the final checkpoint. No merge, push, deployment or production Firebase change was made.

The audit found a UTC-dated ranking action, provider memoization and persistent search cache, local profile, reversible library likes, playback and queue controls, graph confidence and popularity scoring, private recording guards, consent handling and revision-guarded writes. The earlier implementation reports describe the production graph as disabled. Phase 2.1 keeps that boundary. The new orchestration replaces the dated action and reuses those modules. The service worker now includes discovery.js and the cache version assertion follows the new shell.

## Verification

Baseline and final runs used synthetic fixtures and local Chromium, with a disposable demo Firestore emulator for backend integration. Initial environment failures required the existing Python Playwright environment, installed Chromium, a compatible Java runtime and loopback access. Reruns passed.

| Suite | Result |
| --- | --- |
| Node catalog, music, functions, publishing, relationships, hybrid and evaluate | Passed before and after |
| Python browser, foundation and integration | Passed before and after, including conversion, playlist editing, migration, private playback, cross-tab changes, import rollback and offline shell |
| Python firestore with PB_TEST_API, PB_TEST_UI, PB_TEST_INTEL and PB_TEST_INTEL_UI enabled | Passed before and after, including cloud, sharing, graph, intelligence UI and rules |
| node tests/discovery.mjs | Passed local boundaries, DST, timezone return, profile separation, clustering, filtering, deduplication, novelty and bounded radio tests |
| Python tests/discovery.py | Passed 390 px viewport, keyboard skip, saved selection reload, manual replacement, history search, HTTP failure, offline reopening, preference persistence, actual queue append with a player double and cross-tab private recording checks |
| npm run build | Prepared 62 public assets |

A single Node run selected 20 of 100 unique synthetic candidates in 4.28 ms. The existing 10,000-track browser fixture measured 12.7 ms write, 6.3 ms read and 64.1 ms encode plus validation. These are local samples. The [request measurements](DISCOVERY_CACHE_STRATEGY.md) distinguish local cache hits and provider calls.

## Limits before release

- Live external catalog quality, embed availability, background restrictions, physical mobile devices, assistive technology and production load were not validated. Tests used controlled provider responses. Radios stop when terms or results run out. The player can require another interaction.
- Freshness depends on available metadata and candidate supply. Names are provisional. A song with missing language cannot benefit from a language preference. Mixes refresh together. The previous discoveries view uses a date picker and searchable list.
- Discovery storage is bounded and browser-specific. Revision conflicts can require reopening. Private or history-disabled sessions cannot persist a new daily edition. Very large archives and simultaneous tab refreshes need further load testing.
- Graph processing stays disabled in production pending the existing operational review. No production recommendation quality or retention claim follows from the tests.

See [feature map](RETENTION_FEATURE_MAP.md), [architecture](DISCOVERY_ARCHITECTURE.md), [ranking](DISCOVERY_RANKING.md) and [privacy](PERSONALIZATION_PRIVACY.md).
