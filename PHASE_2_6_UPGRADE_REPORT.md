# Phase 2.6 · Community discovery

Starting v3 commit `c41ab26d1ab1402053bb8c5f1eeb67d2eaac84b0`. The commit introducing this report is the local checkpoint. The pre-existing untracked export.js remains outside the build and checkpoint.

## Changes

Open Community from the main navigation. Publish from a saved playlist or folder, review the fields and choose public explicitly. Use My Shares for later changes. The old browser feed and its direct publishing route have been retired. Historical records receive no automatic listing. The existing share service remains the only authoritative catalog.

Explore offers recent and updated shares, automatic selections, weekly rotation, Hidden Gems, category and folder views, local interests, bookmarks, favourites, dismissals and recent exploration. Detail pages add publisher context, related collections, playlist radio, combined playback, a destination for individual imports and expanded reports. There is no popularity or human editorial claim.

## Verification and limits

The static build, standalone Node and browser regressions, emulator suites and Sessions load test passed locally. A full Explore page measured 14 logical reads and one throttle write. Filtering a fresh window needs no backend work. Discovery and local feedback views cover at most 120 loaded shares. Related uses a single recent page. Radio uses text search and has sparse language evidence. Revocation cannot recall copies or immediately clear an idle screen.

No production changes, deployment, push, paid search service, historical dataset activation or new authentication. Production Sessions and graph activation remain outside this release. Firestore rules and indexes remain proposed. Operator review and the later SEO release are separate.

## Implementation notes

- [Architecture and reuse](COMMUNITY_DISCOVERY_ARCHITECTURE.md)
- [Publication contract](COMMUNITY_PUBLICATION_CONTRACT.md)
- [Ranking and confidence](COMMUNITY_RANKING_ENGINE.md)
- [Search bounds and indexes](COMMUNITY_SEARCH.md)
- [Privacy and invalidation](COMMUNITY_PRIVACY.md)
- [Manual moderation](COMMUNITY_MODERATION.md)
- [Measured costs](COMMUNITY_COST_ESTIMATION.md)
- [Evaluation and test commands](COMMUNITY_EVALUATION.md)
