# Compatibility scoring v1

Only mutually disclosed dimensions enter a pair. All values range from zero to one.

| Dimension | Weight | Calculation and rationale |
| --- | ---: | --- |
| Recordings | 4 | Intersection divided by union. Specific versions provide the strongest evidence. |
| Artists | 3 | Same Jaccard ratio on complete credits. Collaborations and aliases can be ambiguous. |
| Genres | 2 | Sum of the smaller share for each shared label. Broad style can link different catalogs. |
| Languages and categories | 1 each | Same shared mass. Both can span many unrelated recordings. |
| Behavior | 1 | One minus mean absolute difference across three ratios. Only comparable within matching periods. |

These are product heuristics. The score is 100 times the weighted mean before rounding. Coverage is 100 times eligible weight divided by 12. Components round separately for display. Withheld fields earn no automatic matches. A subset can still be more similar than the complete preferences.

Require matching period labels, at least 6 eligible weight and at least three disclosed identities each in the same artist or recording dimension. Otherwise only exploratory components appear. Confidence stays limited even at full coverage because dates, authenticity and sample representativeness are unknown. Identical period labels can span different calendar dates.

music.key retains normalized titles, credits, version differences and ISRC where supplied. Names alone are provisional. No fuzzy matching, composition equivalence, Aura weight or relationship inference occurs. Sorted shared labels keep floating-point summation symmetric. Synthetic tests include 60% for three of five matching credits and tracks and 83% with differing genre and behavior evidence.
