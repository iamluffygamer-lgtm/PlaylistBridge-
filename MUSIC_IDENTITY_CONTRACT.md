# Local identity summary v1

dna.js exports summary(periodStats). Only the aggregate return value is intended for future compatibility review. Internal analysis results contain private recording details and must remain local. This phase implements no transport, identity lookup or Music Match feature.

| Field | Type and interpretation |
| --- | --- |
| version | Integer 1 |
| sample | sparse below 10 events, developing for 10–49, established from 50. These describe sample size only. |
| artistCoverage, languageCoverage | Known-credit or language-tagged plays divided by plays |
| artistDiversity | Distinct artist credits divided by credited plays |
| songDiversity | Distinct recording keys divided by plays |
| firstObserved | Recordings first seen in this period divided by plays |
| artistShares | Up to five leading credit counts divided by credited plays, in descending order, without credit names or hashes |
| languages | Pairs of normalized two- or three-letter labels and shares of language-tagged plays, filtered from the ten leading labels |
| timeBands | Pairs of local six-hour band names and fractions of all plays |

Ratios are rounded to hundredths and return null for zero denominators. Empty distributions are arrays. Rounding, truncation and label checks can leave totals other than one. Language syntax does not establish verified language identity.

Consumers should reject unsupported versions, invalid ranges and unrecognized structure. Material changes to units or meaning need a new version. Do not serialize the original worker result. This projection contains no session list, calendar boundary, timestamp, playlist, persistent identifier, raw recording or capability. Aggregates may still be identifying in combination. Future transmission would need its own permission, disclosure and privacy review.
