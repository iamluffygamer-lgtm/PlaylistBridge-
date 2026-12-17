# Personalization and privacy

The profile is calculated in memory from this browser's library, preferences and history. Personal selections, explicit feedback and counters use local IndexedDB. No registration, Firebase Authentication, tracking identifier, paid API or new contribution path is used.

| Action | Data leaving the browser |
| --- | --- |
| Build the local profile, read history or rerank | None for computation |
| Search for recommendations or continue radio | Individual artist or genre terms and result limit through the existing Apple search function |
| Open community options | Existing status request and, on explicit lookup, sampled song identifiers and selected filters |
| Display artwork or play a song | Existing artwork URLs, video lookup query and embedded player requests |
| Share song | User-selected title, artist and provider search link through native share or clipboard |
| Save a playlist | Local library edit. The existing opted-in follow setting can update a previously contributed playlist |

Private listening pauses new discovery snapshots, evaluation counters, provider search caching and radio extension. Previously saved selections remain readable. Explicit likes, playlists and settings can still be saved. Disabling listening history also pauses new archive recording. Disabling personalization uses general searches while retaining explicit exclusions and keeping earlier history accessible. Anyone sharing the browser profile may see saved history.

Use Discovery settings to restore exclusions and reset preferences. Delete discovery history separately to remove saved recommendations and counts. Delete all personal data uses the existing full-store cleanup. A portable library backup does not restore discovery snapshots or all discovery-specific preferences.

Local counts cover generation, cached opens, selected plays, likes, playlist saves, rejection, continuation and some failures. Counts are per browser, can be lost or reset and do not identify people, establish retention rates or measure successful playback. Provider fallbacks and concurrent write conflicts can undercount failures. No counters are sent to analytics.
