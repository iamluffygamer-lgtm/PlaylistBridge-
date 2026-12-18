# Phase 2.5 historical Sessions operation and bandwidth model

For the current defaults see [Phase 2.5.1 benchmarks](INFRASTRUCTURE_BENCHMARKS.md) and [budget strategy](CLOUD_BUDGET_STRATEGY.md).

The local Admin SDK test wrapped transaction get and set calls on the disposable emulator. These are logical calls in successful uncontended paths. They exclude retries, index work, hosting overhead and billing rules.

| One request | Reads | Writes |
| --- | ---: | ---: |
| Create, including two throttles and daily counter | 4 | 4 |
| Unchanged poll | 2 | 1 |
| Mutation including throttle | 2 | 2 |

An unchanged response still reads the room and updates a distributed rate bucket. A synthetic room with 100 short Sample titles and one host measured 12,235 bytes of serialized storage and 13,111 bytes of projected JSON. Longer metadata and operation history increase size. The serialized ceiling is 524,288 bytes.

## Two-hour simultaneous cohort

Assume four visible devices per room, polling every 30 seconds for 120 minutes. Ignore idle slowdowns, failures and cache effects. Each room creates once, previews and joins three times each and makes 40 further mutations including closure. This yields 960 polls and 1,007 invocations. Reads are 4 + 2 × 1,006 = 2,016. Writes are 4 + 963 + 2 × 43 = 1,053.

Assume 750 bytes per incoming request on average, 200 bytes per small response and 13,111 per full response. With 96 changed polls and 44 full mutation responses, egress is 140 × 13,111 + 867 × 200 bytes per room. Request and response columns below use decimal MB. Storage is the measured example scaled linearly, excluding indexes, counter documents and subsequent growth.

| Rooms | Invocations | Reads | Writes | Room MB | Request MB | Response MB | Expired room deletes |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 10,070 | 20,160 | 10,530 | 0.122 | 7.55 | 20.09 | 10 |
| 100 | 100,700 | 201,600 | 105,300 | 1.224 | 75.53 | 200.89 | 100 |
| 500 | 503,500 | 1,008,000 | 526,500 | 6.118 | 377.63 | 1,004.47 | 500 |
| 1,000 | 1,007,000 | 2,016,000 | 1,053,000 | 12.235 | 755.25 | 2,008.94 | 1,000 |

Manual cleanup adds roughly one read per expired room plus query overhead. With four separate IPs active across 120 aligned minute windows, allow another 481 rate bucket expirations per room including the creation bucket. That adds approximately 4,810, 48,100, 240,500 or 481,000 deletes respectively, plus one daily counter per UTC day. Shared IPs can reduce that count and increase throttling. TTL and manual cleanup should not both be counted for the same deletion.

These are hypothetical loads. The default creation cap is 25 rooms per UTC day. No price, quota or free service guarantee is assumed. Distributed polling writes and reads are a release blocker at scale. Before any live pilot, measure retries, actual payloads and provider quotas, evaluate an edge request limiter and compare a managed fan-out service with slower or manual refresh.
