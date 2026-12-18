# PlaylistBridge V3 · Phase 2.5.1

Starting v3 commit 031486dd494838cd57dea7b5620bf98a46a1b80a. The commit introducing this report is the local checkpoint. The pre-existing untracked export.js remains excluded.

## Recommendation

Keep Sessions on the existing emulator-only Netlify and Firestore architecture. The optimized path prioritizes collaborative queues and explicit playback cues. Manual refresh remains available. Only consider a separate Durable Objects prototype if faster live delivery becomes necessary. No new external account, credential, dependency, deployment or billing change was required.

## Before and after

| Two-hour, four-person projection | Phase 2.5 | Phase 2.5.1 | Reduction |
| --- | ---: | ---: | ---: |
| Handler invocations | 1,007 | 367 | 63.6% |
| Firestore reads | 2,016 | 736 | 63.5% |
| Firestore writes | 1,053 | 413 | 60.8% |
| Response body bytes | 2,008,940 | 90,300 | 95.5% |

The projection assumes 90-second polling, gzip, short metadata and no extra history fetches. It excludes possible idle and prepaid savings. The emulator’s separate fixed-work 500-room wave kept all 2,500 calls and reduced response bytes from 4,511,649 to 817,498. It used six room workers. The test did not simulate 500 simultaneous network connections.

## What changed

- A browser transport and server store adapter isolate synchronization from queue, voting, Battle, cue and management rules. The previous authorized snapshot format remains available.
- Idle, paused, hidden and closed views stop automatic checks. Backoff, tab locks and pending-read coalescing reduce duplicate work. Vote and cue changes can use a single-revision patch. Selection history supports authorized pagination and prefix reuse.
- The limiter can reserve a second same-minute state read in Firestore. Authorization still reads the room every time. Warm-process serialization reduces local transaction conflicts. Browser and server caches remain scoped to authorized data.
- The default creation cap fell from 25 to four per UTC day. Creation also checks forecast read, write and byte capacity. Existing rooms remain accessible when new admissions are refused.

## Verification and limits

Existing Node, browser and combined emulator suites passed alongside new infrastructure checks. Tests include separate limiter instances, access removal after prepayment, expiry, idempotency, malformed and oversized input, missing revisions, page conflicts, queue votes, browser disconnects, cache revocation and recovery. The build prepared 77 public assets. No production Firebase activity, ingestion, graph activation, private dataset use, push or merge occurred.

The system does not enforce a provider billing ceiling. Operator plan limits, burst traffic, cleanup, multi-instance contention and provider-side compression still require review before any live activation.

## Further reading

- [Infrastructure audit](INFRASTRUCTURE_AUDIT.md) and [transport comparison](REALTIME_TRANSPORT_COMPARISON.md)
- [Transport contract](SESSION_TRANSPORT_ARCHITECTURE.md) and [cache policy](CACHE_OPTIMIZATION.md)
- [Budget strategy](CLOUD_BUDGET_STRATEGY.md), [benchmarks](INFRASTRUCTURE_BENCHMARKS.md) and [scalability limits](SCALABILITY_LIMITATIONS.md)
