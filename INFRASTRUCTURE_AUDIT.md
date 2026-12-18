# Infrastructure audit · Phase 2.5.1

Baseline v3 commit 031486dd494838cd57dea7b5620bf98a46a1b80a. The initial disposable run reproduced 4 reads and 4 writes for creation, 2 and 2 for a mutation, 2 and 1 for an unchanged poll, and 13,111 bytes for the synthetic 100-song projection. See [benchmarks](INFRASTRUCTURE_BENCHMARKS.md).

## Where requests go

| Surface | Work and cost drivers | Decision |
| --- | --- | --- |
| Sessions | A distributed IP transaction precedes a room transaction. Creation also reserves a creation bucket and a daily counter. The whole room contains membership and the revision. | Reauthorize on every read. Reduce frequency, reserve adjacent read slots, serialize local competitors, send deltas and gzip. |
| Cloud sharing | Publication of N parts needs roughly three reads and N + 6 writes. Verification scales with saved keys. Updating a collection replaces its parts. Engagement and abuse reports cost extra writes. | Keep private snapshots guarded. Cache only verified public revision parts after a fresh metadata read. |
| Shared landing pages | share.js resolves legacy playlist metadata through REST or delegates to landing.mjs. The page can request metadata again, a paginated overview and explicit imports. | Retain revalidation and selective loading. No unconditional HTML cache of revocable links. |
| Community | A public discovery query can return 13 rows plus its throttle transaction. Repeated visits and pagination multiply costs. | Preserve bounded pages, visibility tests and cursors. Avoid a stale public listing cache. |
| Music Intelligence | Submission, consent checks, withdrawal, duplicate checks, alias reads, job receipts and aggregate updates can exceed the original input size. Rankings and rebuilds have additional query and write costs. | Keep ingestion gated. Reuse canonical digest work locally. No processing of private datasets. |
| Knowledge graph | Graph jobs and neighbor materialization amplify writes. Recommendation lookups fan out into metadata and eligibility reads. Journey expansion already uses a request-local map and traversal limits. | Keep production disabled. Do not cache consent-sensitive results across requests. |
| iTunes and Odesli | Each function can invoke an external metadata or linking service. Private queries, repeated lookups and providers’ own limits matter even without Firestore. | Preserve browser pacing and IndexedDB. Separate private and refresh requests in the in-flight lookup key. |
| ytsearch | Keyless resolution can try multiple upstream lookups. Playback and prefetch add provider traffic. | Preserve explicit playback boundaries and no-store behavior. No new audio or media cache. |
| Instagram and reelSong | Caption and reel resolution can make sequential requests to external pages or embeds. | Keep outside local flows. Review failure rates and edge limits before high traffic. |
| Feedback | feedback.js forwards explicit user submissions to an external handler. | Never memoize personal messages. Require upstream abuse controls for public traffic. |

The Firebase Admin connection already reuses a project-bound instance. Netlify handlers still initialize separately on cold starts. The cloud handler enforces a per-process concurrency ceiling, project configuration and origin restrictions. The lightweight guard used by provider functions has local windows only. It cannot enforce a global hosting quota.

## Data and lifetime

Keep durable publications, canonical metadata, opted-in observations and existing graph records in their current stores. Temporary rooms remain a single bounded document in an isolated namespace. Doubling state across databases would introduce two expiry paths, extra transfers and ambiguous revocation. The stored 100-song fixture grew from 12,235 to 12,266 bytes for admission and change metadata. No metadata-only read avoids fetching that document from Firestore.

My Library, local recommendations, Rewind, Aura, Music DNA, Match calculations, local Studio generation and local recap export require no Sessions API. Music Identity and Match browser tests check provider traffic and disclosure. The main application can still load its ordinary static dependencies. Online discovery, playback and explicit publication have separate costs. No new analytics or production feature activation was added.

The offline shell caches only tracked static paths. It does not intercept API responses. See [cache policy](CACHE_OPTIMIZATION.md), [budget controls](CLOUD_BUDGET_STRATEGY.md) and [scaling limits](SCALABILITY_LIMITATIONS.md).
