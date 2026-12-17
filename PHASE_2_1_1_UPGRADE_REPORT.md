# Phase 2.1.1 · Historical music dataset preparation

17 December 2026 · v3 · Local preparation completed

**Migration decision — stop.** The backup contains 21,164 documents but no documented intelligence permissions. Zero historical observations were approved. The pipeline produced no aggregated relationships, made zero Firestore reads or writes and contacted no external service. The public app, graph worker, production flags and recommendation defaults are unchanged.

The [sanitized audit](HISTORICAL_DATASET_AUDIT.md) gives the independently reproduced totals, quality analysis, commands and private output schemas.

## Implementation and verification

The Node script streams the path map with a UTF-8 decoder, checks record size and validates each JSON member separately. SQLite indexes replace a full in-memory catalog. Transactions checkpoint every 250 source documents. A source digest, code and runtime signature and processed-prefix digest protect resumption. Restarting scans the source again, skips committed transformations and regenerates sorted outputs with per-file temporary writes and renames. Partial output generations should be ignored until the process exits successfully. Disk space must cover the index, outputs and temporary work. An individual alias group or list of duplicate sources is materialized together.

Identity and normalization come from identity.js. The existing intelligence catalog candidate contract validates possible artist/title interpretations. The classification taxonomy is referenced for compatibility only. Without evidence, no labels are assigned. The existing relationships module counts the bounded sample for small sets. No relationship weights are computed or saved. No Firebase SDK, export utility or enrichment adapter runs.

| Local verification | Result |
| --- | --- |
| Full dry-run and normal run | Identical statistics and migration preview |
| Replay from completed checkpoint | All seven JSON and JSONL files byte-identical |
| Synthetic interruption and resume | Matched clean dry-run, including duplicates and conflict handling |
| Parser and input checks | Passed Unicode, punctuation, featured credits, order hypotheses, four version types, malformed JSON, invalid fields, multiple songs and chunk boundaries |
| Node tests | catalog, music, functions, publishing, relationships, hybrid, evaluate, discovery and historical passed |
| Static build | 62 public assets. No new app asset or endpoint |
| Git privacy checks | Backup, SQLite checkpoint and seven generated files ignored. No tracked private files |

Measured on Node 26.12.0. The first persistent preparation took 5.18 seconds after the dry-run. Peak process RSS across the combined measurement was 192,480 KiB. JSON and JSONL files totaled 72,451,397 bytes. Including the checkpoint, local files totaled 174,511,429 logical bytes excluding the 13,399,102-byte backup. No live playback, browser or emulator suites were run for this offline change.

## Historical eligibility report

The legacy application could save generated playlists automatically. Neither a saved list, a view, a cache hit nor a public link establishes permission for secondary processing. The lookup source also does not establish redistribution rights. The audit found no evidence sufficient to admit any cohort.

The script requires documented references for original collection purpose, informed consent, metadata permissions, withdrawal mapping and review approval. Missing evidence yields excluded. Even a complete self-asserted record yields requires-independent-validation with eligible=false. No flag can authorize migration. This deliberately separates preparation from any later approval process.

Before a separately authorized pilot, an independent reviewer should verify the original notice, scope and dates, source-specific permission, permitted fields and uses, expiry, correction route and withdrawal capability against each source. Record the reviewer, decision version, evidence references and affected path digests in a private ledger. Keep denied, expired, untraceable and conflicting records out. If original evidence cannot be established, collect fresh voluntary contributions instead. Never infer consent from another copy of a duplicate set.

## Migration preview and scalability

| Stage | Observations | Potential song-pair work |
| --- | ---: | ---: |
| All normalized sets, including flagged | 3,689 | 2,333,756 exhaustive |
| Above 24 unique labels | 2,450 | 2,198,567 exhaustive, held back |
| At most 24 unique labels | 1,239 | 135,189 exhaustive or 50,778 sampled |
| Within size and at least one passing source | 963 | Still requires identity and rights review |
| Approved today | 0 | 0 |

The 1,239 size-compatible sets contain 14,426 distinct text labels. Actual resolved song and artist counts remain unknown. The existing worker checks the whole retained source against 2,000 observations and the catalog against 6,000 song IDs. Its 24-track limit, top 50 neighborhoods, 24 daily attempts, leases, revision fences and budget checks remain intact. Smaller upload batches alone cannot satisfy whole-source checks. Splitting a long list into independent votes would distort support.

### Capacity scenarios

Use the existing [graph cost model](GRAPH_COST_ESTIMATION.md). Let N be retained observations, S distinct eligible songs, H combined song and artist neighborhood documents, C changed documents and B the ceiling of H divided by 50. Estimate incremental reads as N + S + H + 8 + 7(B + 1), and writes as C + B + 4. A forced build omits H existence reads and rewrites H. Assume 5 KB per neighborhood for sizing only.

| Hypothetical scenario | Forced reads | Incremental reads | Full writes | Active storage |
| --- | ---: | ---: | ---: | ---: |
| N=963, S=4,000, H=2,000 | 5,258 | 7,258 | 2,044 | 10 MB |
| N=3,689, S=91,631, H=91,631 | 108,166 | 199,797 | 93,468 | 458 MB |

The second row is unsupported and treats each playlist label as one song solely to stress the model. It is not a song count or a forecast. A pilot with 100 changed documents in the first scenario would write about 144 documents. Allow at least two generations during replacement, about 20 MB and 916 MB respectively, plus catalog, indexes, manifests, evidence ledger, ingestion, cleanup, retries and corrections. Artist computation can add up to another sampled pass. No pair-level Firestore writes are proposed. Regional billing and observed neighborhood sizes would be needed for currency estimates.

### Future processing and correction plan

1. Reconcile approved source references to verified recordings, keep version conflicts separate and recompute deduplication on resolved IDs. Measure combined existing and new retained counts before any pilot. Reject over-budget cohorts and oversized lists.
2. In isolated synthetic or emulator evaluation, compare the existing bounded worker with an offline snapshot design. Partition by stable set digest, checkpoint source revision and track changes by source and resolved ID. For large workloads reduce global support and pair counts before scoring. Combining only shard-local top lists loses cross-shard evidence.
3. For any future approved build, generate immutable song and artist neighborhoods with a versioned manifest, counts, checksums, evidence revision and expiry. Validate support, leakage, diversity and regression metrics. Recheck fences and budget before atomic publication. Keep the current provider available during failed builds.
4. Map each source to its deduplicated set. On withdrawal revoke that source immediately, invalidate affected snapshots and stop serving stale neighborhoods. Remove a set only when its last independently eligible source is gone. Recompute support denominators, affected neighbors and artist credits. A corrected alias may change both old and new sets. Rebuild fully if the affected scope is uncertain. Rollback must never restore withdrawn evidence.

## Recommendation integration plan

No browser should receive the backup, lookup dump or private observations. Following separate approval, expose only permitted verified catalog matches or thresholded aggregate candidates behind existing provider flags, timeouts, cache expiry and budget controls. Keep current local and provider fallbacks when evidence is absent, stale or withdrawn.

| Surface | Possible future use |
| --- | --- |
| Song matching | Use reviewed aliases as low-confidence retrieval hints. Require corroboration for automatic links and keep version qualifiers. |
| Discover Daily and Weekly | Blend a bounded graph candidate pool through existing ranking. Maintain local exclusions, recency, affinity and weekly diversity. |
| Daily Mixes | Expand existing clusters only with supported artist, genre or language evidence. |
| Song Radio and Similar Songs | Retrieve supported neighbors by recording ID with minimum support and confidence. |
| Playlist Radio and Smart Extend | Reuse sampled seed IDs, combine evidence, exclude known recordings and leave queue controls local. |
| Artist discovery | Resolve credits independently and suppress ambiguous artist links before recommending related artists. |
| Future Mood Studio | Use separately established, permissioned mood evidence. Historical co-occurrence supplies no mood annotation. |

This checkpoint contains only the ignore rule, offline code, synthetic tests and sanitized reports. The existing local export utility remains outside the commit. No deployment, push or production activation was performed.
