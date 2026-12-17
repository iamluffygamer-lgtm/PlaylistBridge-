# Ranking decisions

The shared music profile weighs saved tracks, likes, plays, replays, acceptance and explicit artist and genre choices. Discovery adds preferred language matches where metadata exists. A skipped play carries a small negative weight of 0.5 before time decay. A Quick discovery skip moves forward and can defer a track in the next selection. Only explicit rejection and hidden credit names block tracks.

Daily ranking adds two points per non-skipped play in the last seven days among the latest 40 history entries. Weekly ranking retains the base time decay without this boost. The local calendar date rotates a search among up to eight leading artists and genres. Missing genre evidence falls back to a rotating general music search. Disabling personalization excludes the personal pool and profile signals.

## Shared selection

- Deduplicate and filter before considering up to 600 tracks. Keep music.js ranking and reasons for positive matches. Other eligible tracks retain their provider or local origin.
- Prefer tracks outside the last seven selections of the same type or four weekly selections. Also defer recent positive discoveries. Repetition costs 1,000 points, a repeated artist costs five per earlier occurrence, missing the familiar or new target costs two and missing profile evidence costs one. Lower cost wins with existing rank as tie breaker.
- The default aims for two familiar tracks per five. Song of the Day normally prefers a discovery. These are soft targets. A narrow catalog can repeat artists or yield fewer songs.
- Daily Mixes group the selected pool by actual genre, language and credit. Each group needs three tracks. Keep up to 20 per group and reject overlap of 60% or more of the smaller group. Stop at six.
- New artists excludes local and previously suggested artist names. Cards show one representative recording per credit. Identical name strings are ambiguous. Name-level filtering can suppress unrelated credits. No verified artist merge is inferred.
- Rediscover excludes recent recorded plays and skips. Incomplete history cannot establish when a listener last heard a song elsewhere.

Radio batches use the original station context and music.js rank with the full queue excluded. The community graph keeps its existing confidence and popularity semantics. No claim of global rarity follows from PlaylistBridge observations.
