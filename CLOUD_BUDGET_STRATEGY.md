# Cloud budget strategy

## Admission and monitoring

session-budget.mjs updates sessionBudgets/{UTC day} in the same transaction as a successful creation. It stores a creation count, expiry times of rooms still potentially active at admission, estimated totals, remaining allowances and a slowdown flag. No per-poll telemetry write is required. Count is observed. Active entries are a conservative same-day approximation because closed rooms can remain readable and expired timestamps are filtered at the next creation. Previous-day rooms and carryover require separate review.

For a reservation let P equal seats times the ceiling of lifetime seconds divided by base poll seconds. Let M equal the revision cap plus twice the lifetime membership cap. Let J be the lifetime membership cap. Allocate 1 + P + M + J invocations, twice that plus 2 reads, and 4 + P + J + 2M writes. Cleanup estimates one room, one creation bucket and one bucket per seat-minute. Estimated transfer assumes 14,000 bytes per invocation. Estimates include no provider-side measurements. Manual refresh, invalid requests, repeated pages, retry storms, unusually long text and separate cloud features can exceed them.

| Environment control | Default | Effect |
| --- | ---: | --- |
| PB_SESSION_DAILY | 4 | Absolute accepted creations per UTC day, reduced from 25 |
| PB_SESSION_READ_BUDGET | 22,000 | Maximum projected daily room reads |
| PB_SESSION_WRITE_BUDGET | 10,000 | Maximum projected daily room writes |
| PB_SESSION_SLOW_AT | 80 | At this percentage of either allowance, a newly admitted room doubles its base interval |
| PB_SESSION_POLL | 90 | Base seconds, configurable from 15 to 300 |
| PB_SESSION_MANUAL | false | true advertises zero automatic polls, effective on next response |
| PB_SESSIONS_STOP | false | true rejects all Sessions operations |
| PB_BUDGET_BYTES | 52,428,800 | Existing limit also bounds 512 KiB creation reservations |

Requests exceeding any admission threshold fail atomically with ROOM_BUDGET. Existing rooms retain access subject to authorization, expiry and rate limits. A counter from the previous version lacking estimates fails closed for new admissions until rollover. Budget pressure does not grant new privileges. Global shutdown does not disable local playlists. Existing publishing, intelligence and graph switches remain separate. No alerts, paid upgrades or account changes are configured.

An eight-seat two-hour room reserves 640 polls, 864 potential mutations, 1,537 calls, 3,076 reads and 2,404 writes. Four reserve 12,304 reads and 9,616 writes. The fourth receives slower polling. Four-hour rooms reserve 3,044 writes each, so a fourth would exceed the projected write allowance. No unused reservation is reclaimed mid-day.

## Limiter

The existing IP/action HMAC minute counter is shared by all clients and processes. A compact state check may atomically charge two slots, using one immediately and retaining the other in the local process. At the last remaining slot it charges one. A second process sees both charges. Losing a process or expiring a window wastes any unused slot. Serialized local admission prevents double consumption. Other operations pay one slot each on the same counter. Every request still checks the room and credential. A cold unchanged read costs two reads and one write. A prepaid read costs one read and no writes. At 90 seconds between checks, do not assume any prepaid benefit for an isolated participant.

The short-lived grant is for IP traffic only. Per-member mutation and vote counters remain transactional. An identity-only limit cannot protect the lookup needed to authenticate unknown secrets. Edge filtering could reject obvious floods earlier, but a [location-scoped edge limiter](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) is insufficient as a global authority. Infrastructure controls need trusted header replacement and independently verified enforcement.

## Capacity estimate

[Firestore quotas](https://firebase.google.com/docs/firestore/quotas) list one eligible free database, 50,000 reads, 20,000 writes and 20,000 deletes daily, 1 GiB stored and 10 GiB monthly outbound. Daily reset is around Pacific midnight. UTC reservations do not align exactly. TTL deletes require billing. The cleanup script can instead delete expired room documents in batches on the emulator. Budget and rate documents need their own reviewed cleanup plan for a live system.

Reserve half the published daily operation quotas for other features and variance. The four-person model in [benchmarks](INFRASTRUCTURE_BENCHMARKS.md) allows floor(25,000 / 736) = 33 rooms by reads and floor(10,000 / 413) = 24 by writes. Allowing 482 cleanup deletes per room yields 20 by deletes. These are independent planning bounds. The actual configured default remains four admissions. Phase 2.5’s 25 rooms at 1,053 writes would use 26,325 writes before other services.

[Netlify credit pricing](https://www.netlify.com/pricing/) lists 300 monthly Free credits, 2 credits per 10,000 web requests, 10 per function GB-hour and 20 per bandwidth GB. Assuming 1 GB for 100 ms per invocation, 367 calls and 90,300 outbound bytes use about 0.177 credits per modeled room. Reserving 60% for deployments, static requests and other features leaves about 677 such rooms per month by this estimate alone. Actual allocated memory, runtime, payloads, plan type and deploy activity must be measured. [Credit plan documentation](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) describes plan limits. Nothing here guarantees cost-free service or caps malicious invocations.
