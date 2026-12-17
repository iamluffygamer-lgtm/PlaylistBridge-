# Candidate admission and ranking

A text search alone supplies no mood evidence. Studio distinguishes original editorial programming, locally classified playlist titles, eligible community associations, seed relationships and optional general genre suggestions. It keeps the normalized recording comparison from music.js. Different versions remain separate where metadata permits.

## Hard checks

Reject hidden credits and disliked keys, explicit artist or song matches, excluded recording labels and blocked categories. A category exclusion also rejects untagged candidates. Artist matching checks full normalized words in primary and featured credits and titles. Variants use the supplied title and version metadata. An unlabelled cover or an unrelated artist with an identical credit can evade or over-trigger these checks.

Required language accepts only matching editorial or supported community and graph metadata. Arbitrary imported language strings do not qualify. Required voice accepts annotated editorial candidates. Unknown voice and language fail their respective strict filters. Composition references do not guarantee that a video lookup will find the intended arrangement.

## Soft signals

The exported scoring object sets 24 per category match, 18 for an explicit artist or title, 12 for a seed or graph connection, eight for a matching genre and a seven-point recent-result penalty. Double gives a selected category twice its normal weight. Five discovery modes shift known tracks by up to 12 points. Missing history contributes no positive evidence of novelty. Known duration can add up to six points for approaching the target minutes divided across the requested count. Unknown lengths contribute nothing. No BPM, loudness, valence or acoustic transition is inferred.

Mood requests require category support, selected seed or artist support, or an explicitly enabled general genre suggestion with matching genre metadata. For example, opting into Pop for Happy can return general Pop suggestions. Those rows report genre evidence. Stage requests require matching tags or the optional genre fallback. The shared ranker applies bounded artist affinity and a repeated-artist penalty. Variation applies a previous-preview penalty and the existing deterministic score perturbation. The score is for ordering only.

Journey allocates the requested count evenly, assigning remainders to earlier stages. Scarce stages can be short. Recording keys are reserved across stages. Partial and stage regeneration draw from unused candidates and preserve locked tracks. If a retained song conflicts with hard filters, change the filters or unlock the song first.
