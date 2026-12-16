# Planning estimates

For 24 unique tracks each, before duplicate suppression, per day for one song pass. Artist processing adds at most the same sampled work. Candidate filtering after counting saves output writes but cannot recover missed pairs.

|Sets|Naive pairs|Sampled pairs|Two passes|
|---:|---:|---:|---:|
|100|27,600|7,200|14,400|
|1,000|276,000|72,000|144,000|
|10,000|2,760,000|720,000|1,440,000|
|100,000|27,600,000|7,200,000|14,400,000|

These are computational scenarios, not deployed capacity. Use no monetary extrapolation without reviewing current regional prices.

## Firestore model

One invocation over N retained sets and S distinct eligible songs, H combined directed neighborhoods, B = ceil(H/50), C changed documents. Approximate successful incremental reads = N + S + H + 8 + 7(B+1). Writes = C + B + 4. A forced rebuild skips H existence reads and sets C = H. Counts exclude retries, empty-query minimums, index charges, cleanup and Phase 1.3 ingestion. A correction costs another refresh, with invalidation already inside Phase 1.3 withdrawal. No pair-level writes. A query consumes six snapshot/control reads and at most one per requested ID or twelve traversal reads. Rate and budget reservations each add one read and one write. A status call uses only throttle. Sixteen daily query shards each reserve up to 12,500 graph reads. Worker attempts are capped at 24 daily.

Illustrative one-day cold build assuming S = 2N, H = N, C = H, 5 KB per neighborhood and no previous retention. Same-day full correction has similar upper cost. Storage excludes canonical catalog, indexes, old generations and manifest.

|Sets|Reads|Writes|Active neighborhood storage|Invocations|
|---:|---:|---:|---:|---|
|100|429|106|0.5 MB|1|
|1,000|4,155|1,024|5 MB|1|
|10,000|41,415|10,204|50 MB|Unsupported|
|100,000|414,015|102,004|500 MB|Unsupported|

Large rows are extrapolations only. The worker rejects more than 2,000 unexpired observations after at most 2,001 source reads. Even 100 daily sets can exceed that with 30-day retention. Before scaling, partition the aggregation and manifest, maintain per-set deltas and schedule safe cleanup. The current worker deliberately fails closed.
