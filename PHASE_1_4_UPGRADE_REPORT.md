# PlaylistBridge V3 · Phase 1.4

**Local graph pilot verified on v3. Production remains disabled.**

## Readiness and implementation

The [readiness audit](MUSIC_KNOWLEDGE_GRAPH.md) identified incomplete Phase 1.3 Git finalization. Commit 34523ff preserves the tested work. The graph uses existing voluntary contribution records and recording IDs. No new account, provider, paid API, playback dependency or browser database migration is required.

- [Relationship scoring](RELATIONSHIP_SCORING.md) covers deterministic sampling, near-duplicate suppression, weighted cosine, support confidence and bounded neighborhoods. A 24-song set produces 72 sampled song pairs.
- [Data model](GRAPH_DATA_MODEL.md), [aggregation](GRAPH_AGGREGATION.md) and [withdrawal](GRAPH_WITHDRAWAL.md) describe immutable song and artist-credit snapshots, operator retries, validation and fail-closed corrections.
- [Hybrid recommendations](HYBRID_RECOMMENDATIONS.md) covers Similar Songs, Song and Playlist Radio, Smart Extend, Smart Shuffle and Hidden Gems. Graph requests require an explicit action. Local playback and provider fallback remain available.
- Explorer and Journey are implemented behind experimental switches. Explorer provides an exact-credit search, ten-result view and equivalent list controls. Journey is bounded to four hops. Coherence is limited to sample coverage and links among up to four seeds.

## Configuration and verification

Every PB_GRAPH switch defaults off. PROCESS controls the worker, SONGS and ARTISTS gate reads, RECOMMEND controls hybrid discovery, EXPLORER controls the UI, JOURNEY controls path search, GEMS controls the popularity filter and DIAGNOSTICS gates inspection. See .env.example and [operator instructions](GRAPH_AGGREGATION.md). No automatic schedule was configured.

The baseline and final regression runs passed locally on macOS arm64 with Node 26.12, Python Playwright, cached Chromium headless shell 1243, Java from Android Studio and Firestore emulator 1.22.0. npm run build prepared 61 assets. The browser harness used loopback adapters, synthetic data and provider doubles.

- Ran node tests/catalog.mjs, music.mjs, functions.mjs, publishing.mjs, relationships.mjs, hybrid.mjs and evaluate.mjs under tests.
- Ran Python browser.py, foundation.py, integration.py and firestore.py under tests with PB_TEST_API, PB_TEST_UI, PB_TEST_INTEL and PB_TEST_INTEL_UI enabled. This exercised cloud, sharing, intelligence, graph and mobile integration suites.
- Verified top 10/25/50, dense hub, seed version separation, duplicate suppression, worker interruption and retry, concurrency, stale response after withdrawal, correction, denied direct access, invalid parameters, budgets and rate limits. The mobile test searched and expanded a node, found a direct path, changed confidence, added a result locally and retrieved a supported song through both radio modes, Smart Extend and Smart Shuffle.
- [Synthetic evaluation](RECOMMENDATION_EVALUATION.md) includes 1k, 10k and 100k logical catalogs. No improvement on real listener data is claimed.

## Release blockers and limits

The [cost model](GRAPH_COST_ESTIMATION.md) distinguishes memory benchmarks from actual Firestore limits. Refresh scans at most 2,000 eligible-sized source records plus one overflow sentinel. It recomputes the whole retained set and reuses unchanged outputs. Partitioned high-volume processing, orphan cleanup, operational scheduling, production cost verification and retention approval remain open. Do not enable production processing.

Artist nodes are provisional recording credits. Rich cross-release artist catalogs need verified mapping. Anonymous poisoning remains possible. Graph matching can miss aliases. The experimental views have limited coverage testing. Real-world quality, long paths, assistive technology, live playback and large cloud workloads remain unverified. No production data, deployments, remote pushes or merges were performed.
