# Firestore operation estimates

These are logical document operations for the current implementation, not billing measurements. No prices, free allocations or hosting entitlements are assumed. Estimates exclude transaction retries, index reads, TTL deletes, bandwidth, function execution, static files, edge controls and provider quotas.

Every API request except configuration status normally reads and writes one rate bucket. Create additionally reads a receipt and the budget, then writes N playlist parts, metadata, manager, budget, receipt and audit. This gives 3 reads and N + 6 writes for publication alone.

| Single-playlist creations per day | Estimated reads | Estimated writes |
|---:|---:|---:|
| 100 | 300 | 700 |
| 1,000 | 3,000 | 7,000 |
| 10,000 | 30,000 | 70,000 |

- Opening the HTML, summary and first overview page costs 6 reads and 3 writes. The open event adds 3 reads and 3 writes. A 50-playlist overview needs four further pages to list all names, adding 8 reads and 4 writes. No tracks load with the overview.
- A part fetch uses 3 reads and 1 write, or 2 reads and 1 write for a validated conditional hit. Full import of 50 parts from an already open screen adds 153 reads and 53 writes including the import event.
- One My Shares visit verifies each known key at about 3 reads and 1 write per key. A full discovery page uses up to 13 result reads and one bucket read/write. Rejected requests and retries also consume capacity.

The byte budget bounds active serialized input only. Temporary documents, tombstones, metadata, automatic indexes and operational overhead increase actual usage. Configure TTL, billing alerts and upstream abuse controls. Stress-test the single budget document, popular share counters and hot IP buckets before increasing limits. Use the publish switch to stop growth and the cloud switch to stop API traffic.
