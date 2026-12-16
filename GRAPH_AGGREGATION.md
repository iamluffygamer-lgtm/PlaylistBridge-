# Graph operations

Use the isolated environment in FIREBASE_STAGING_SETUP.md. Enable PB_INTEL_PROCESS, PB_INTEL_WORKER and PB_GRAPH_PROCESS only in the demo environment for development. Run each operation with node scripts/intelligence.mjs followed by the command.

1. Run drain until pending Phase 1.3 work completes. Use retry for failed evidence jobs and rank for category snapshots.
2. Run graph to recompute both node types. A transaction takes a five-minute lease and reserves one of 24 UTC daily attempts. A second worker fails busy. Work stops above 2,000 unexpired observations, 6,000 songs, 3,000 combined neighborhoods or 25 MB of serialized data. PB_GRAPH_TOP accepts 1–50.
3. Each 50-document batch verifies ownership, rebuild epoch and correction revisions, writes missing content and advances the checkpoint atomically. The final transaction switches the manifest. Readers can keep using a still-valid prior snapshot during ordinary refresh.
4. Use graph-retry after failure or lease timeout. It recomputes candidates and reuses content already written. The cursor is diagnostic. A forced graph-rebuild rewrites all active neighborhoods. The incremental optimization applies to writes, not the input scan.
5. With PB_GRAPH_DIAGNOSTICS enabled, graph-status and graph-cost show coverage, bytes, batch count and query bound. graph-validate checks current references, order, bounds and uniqueness. It does not prove underlying metadata accuracy.

There is no scheduler. A future operator must arrange regular draining, correction refresh and daily recomputation before expiry. Do not enable outside isolated testing until budgets, orphan cleanup and monitoring are approved.
