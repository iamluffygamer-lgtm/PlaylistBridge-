# Firestore schema 1

| Path | Contents and lifecycle |
|---|---|
| sharedCollections/{id} | Active metadata, schema, kind, group, visibility, publicDescription, name, palette, category, optional durationMinutes, ordered item summaries, counts, aggregate opens/imports/shares, millisecond timestamps, logical bytes and revision |
| sharedCollections/{id}/parts/{index} | One playlist per numeric order slot. Name, palette, bounded string labels and revision. Slot identity is revision-specific. |
| shareManagers/{id} | Private SHA-256 digest, token version, revision and update time. Deleted on permanent deletion. |
| cloudBudget/shares | Sum of serialized active publication input bytes. Excludes indexes, replicas and operational data. |
| shareOperations/{digest} | Fingerprint, minimal result and 48-hour expiry. No snapshot body. |
| rateBuckets/{digest-window} | Transactional count per address/action/minute. Cleanup at end of following minute. |
| shareAudit/{random} | ID, operation, millisecond time and 30-day expiry |
| shareReports/{random} | ID, reason, time and 30-day expiry |
| playlists/{legacyId}, stats/global | Existing legacy records, no migration |

A snapshot has at most 50 parts of 500 tracks each, default 2,500 total tracks and 512 KiB of validated JSON. Parts are bounded by the same total cap. The Firestore transaction replaces retained parts, removes surplus parts, and updates metadata, byte accounting, authorization and receipt atomically. An empty folder is valid. No multipart staging objects or cleanup worker are needed.

Revoke removes all parts and replaces metadata with a minimal tombstone. The manager can still delete it. Deletion clears the manager and schedules the tombstone to expire after 48 hours. Use Firestore TTL on expiresAt for sharedCollections, rateBuckets, shareOperations, shareAudit and shareReports. Deletion access checks depend on state, never on TTL timing.

Indexes are proposed in firestore.indexes.proposed.json. Discovery filters active, public and group with createdAt or opens descending and document ID descending as the tie-breaker. Parts and item arrays have index exemptions. No graph writes exist.

## Intelligence and graph

Schema 2 contributions hold current observations and applied evidence. contributionReceipts and contributionFingerprints separate withdrawal and duplicate control. aggregationJobs and songCategoryStats drive moodRankings. See [graph records](GRAPH_DATA_MODEL.md) for graphSnapshots, graphAggregationJobs, songNeighbors and artistNeighbors. The graph uses the default deadline single-field index and point reads. Proposed index exemptions omit the manifest map and adjacency arrays. No rules or indexes deployed.
