# Synthetic evaluation

Run node tests/evaluate.mjs. A deterministic fixture assigns ten songs per group. Three different six-track sets share four recurring songs and use disjoint filler pairs. Test queries on the 1,000-song catalog use 100 separate two-song cases. Each first song predicts the third, a different artist. Test sets never enter the worker. The same pair occurs inside training contexts by design. This is an easy retrieval check with strong selection bias toward covered seeds. It cannot measure real listener satisfaction or generalization to unseen pairs.

|Ranker|Precision@3|Recall@3|MRR|NDCG@3|Catalog coverage|Mean artists|
|---|---:|---:|---:|---:|---:|---:|
|Popularity|.0033|.01|.005|.0063|.004|2|
|Artist|0|0|0|0|.10|1|
|Existing local|0|0|0|0|.10|1|
|Graph|.3333|1|.5|.6309|.30|2|
|Hybrid|.3333|1|.5|.6309|.30|2|

Missing ranks count as misses. Every returned song averaged three appearances across all five methods. The fixture cannot distinguish popularity bias or real novelty. Graph coverage was 40%. Hybrid retrieval and ranking over the synthetic local pool averaged 1.07 ms. No measured advantage over graph-only on this fixture.

## Local measurements

Node 26.12.0, macOS arm64. Single-run in-memory song pass including neighborhood sorting. Bytes represent serialized logical adjacency before display metadata. Peak RSS is cumulative across tests.

|Catalog|Sets|Sampled pairs|Build ms|Sets/s|Bytes|Peak RSS KiB|
|---:|---:|---:|---:|---:|---:|---:|
|1,000|300|4,500|7.76|38,650|243,825|54,800|
|10,000|3,000|45,000|33.10|90,647|2,454,225|97,104|
|100,000|30,000|450,000|270.21|111,025|24,702,225|374,688|

One thousand 24-track ring samples took 23.42 ms. Separate small Firestore emulator measurements including the handler recorded 9.56 ms for similar songs, 10.38 ms for a direct Journey and 64.65 ms for a raced withdrawal, failed publication, drain, refresh and check. These are individual observations. No production throughput, cloud billing, large Firestore load or real playlist evaluation was measured.
