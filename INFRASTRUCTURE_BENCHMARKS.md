# Infrastructure benchmarks

18 December 2026 · Synthetic, isolated Admin SDK and Firestore emulator runs. The baseline used 031486dd494838cd57dea7b5620bf98a46a1b80a before modifying application code. The initial existing Sessions run confirmed the published uncontended counts. The old load process loaded the original handler before optimization.

## Measured fixed-work comparison

The harness builds cohorts of 1, 10, 50, 100 and 500 simultaneously resident rooms. Each starts with a host, two guests, 20 synthetic tracks, voting enabled and a distinct simulated IP per room. A wave checks the unchanged revision, issues two concurrent votes, reconnects the host for a full state read, verifies the exact total, then presents a wrong credential. Votes alternate on and off across waves. Six workers process rooms concurrently, with at most 12 vote calls in flight. These are direct handler invocations using the real local Admin SDK. No hosted endpoint was load-tested.

The table counts transaction get and set calls including attempted work in retries. These numbers are not committed-write or invoice counts. Input and output are JSON body bytes excluding HTTP headers. Binary responses use decoded gzip byte length before JSON decompression. Latency runs from handler invocation to response, excludes external network hops and uses nearest-rank percentiles. Creation and cleanup are separate.

| Rooms | Version | Calls | Reads | Writes | Retries | Input bytes | Output bytes | p50 ms | p95 ms |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Original | 5 | 12 | 9 | 1 | 53 | 9,023 | 9.80 | 3,449.50 |
| 1 | Optimized | 5 | 9 | 6 | 0 | 53 | 1,633 | 8.21 | 16.12 |
| 10 | Original | 50 | 128 | 98 | 14 | 532 | 90,232 | 14.10 | 3,269.15 |
| 10 | Optimized | 50 | 89 | 59 | 0 | 532 | 16,310 | 7.33 | 19.49 |
| 50 | Original | 250 | 642 | 492 | 71 | 2,668 | 451,168 | 9.26 | 3,266.19 |
| 50 | Optimized | 250 | 441 | 291 | 0 | 2,668 | 81,553 | 6.22 | 13.15 |
| 100 | Original | 500 | 1,250 | 950 | 125 | 5,382 | 902,385 | 9.09 | 3,319.33 |
| 100 | Optimized | 500 | 900 | 600 | 0 | 5,382 | 163,183 | 5.99 | 12.14 |
| 500 | Original | 2,500 | 6,268 | 4,768 | 634 | 26,619 | 4,511,649 | 8.90 | 3,337.71 |
| 500 | Optimized | 2,500 | 4,400 | 2,900 | 0 | 26,619 | 817,498 | 5.77 | 11.87 |

All rooms in every wave passed the vote assertions and reconnected successfully. Each wave rejected one invalid key per room. There were zero unexpected authorization failures. At 500 rooms, measured get calls fell 29.8%, set calls 39.2% and response bytes 81.9%. Invocation count stayed fixed by design. Local serialization prevented retries in this run. The original several-second p95 reflects emulator contention and SDK retry timing. Multiple deployed processes would still compete.

Sequential setup for each new room added three calls, eight reads and eight writes. Cleanup used a simulated future cutoff on disposable rooms. Ten batches each read and deleted 50 rooms, taking 114.1 ms originally and 77.2 ms in the final optimized run. The cleanup algorithm is unchanged. Timing variation is not a savings guarantee. Rate and budget counters were discarded with the emulator.

## Two-hour projection

Use the Phase 2.5 comparison assumptions of four visible participants, one creation, three previews, three joins and 40 additional mutations. Budget for every timer at the base interval and no prepaid reuse. This isolates the frequency change from the measured contention result.

| Quantity | Phase 2.5 model | Phase 2.5.1 model | Reduction |
| --- | ---: | ---: | ---: |
| Base poll interval | 30 s | 90 s | Frequency falls 66.7% |
| Polls | 960 | 320 | 66.7% |
| Function requests | 1,007 | 367 | 63.6% |
| Logical reads | 2,016 | 736 | 63.5% |
| Logical writes | 1,053 | 413 | 60.8% |
| Request bytes at 750 per call | 755,250 | 275,250 | 63.6% |
| Response bytes | 2,008,940 | 90,300 | 95.5% |

The emulator measured 843 bytes for a gzip response with 100 short synthetic tracks, 127 for a vote delta and 89 for an unchanged response. The legacy 100-song fixture returned 13,111 bytes of projected JSON before envelope overhead. The model assumes 32 changed polls and 44 full mutation responses at 843 bytes each, 288 unchanged polls at 89 bytes and three previews at 200 bytes. It assumes gzip negotiation and no history paging. Real titles, entry counts, compression support, retries and manual refresh can change this sharply. Every isolated unchanged poll still costs two reads and one write. A second eligible call consuming a prepaid slot costs one fresh authorized read.

## Reproduction

Run node tests/infra.mjs for deterministic codec, fallback, pause, backoff, cache, admission and coalescing checks. Run PB_TEST_SESSIONS=1 python tests/firestore.py for browser and emulator assertions. Run PB_TEST_LOAD=1 python tests/firestore.py separately for the full optimized synthetic cohort. The harness explicitly requires a local demo project and raises admission thresholds only in the disposable benchmark process. To replicate the historical comparison, use the same harness against the baseline handler in an isolated fixture without PB_WIRE=2. The present v1 wire fallback still uses optimized server code.

Regression coverage included all 12 existing Node feature suites, the player double, the new infrastructure suite, all eight existing standalone Chromium suites and the combined Firestore rules, Sessions, sharing, cloud, intelligence, graph and browser tests. The static build prepared 77 tracked assets. No genuine private data, provider load or production requests were used.
