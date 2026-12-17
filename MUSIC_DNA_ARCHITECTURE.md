# Music DNA architecture

Open My Library → Music Identity. The dashboard uses the existing library navigation, buttons, playlist form, privacy settings, history and player. No account, new backend, analytics service or database migration is involved.

## Local analysis

1. music-identity.js requests a period and optional archive anchor. A six-entry in-memory cache keys results by invalidation revision, period type, local start, local day and timezone.
2. A miss starts dna-worker.js. The worker opens the existing PlaylistBridgeDB without requesting a version and aborts an unexpected upgrade. storage.js reads listeningHistory, likedTracks and playlists together in one read-only transaction.
3. dna.js validates and deduplicates sessions, sorts them chronologically and indexes first appearances. One pass per selected interval produces the current and preceding summaries. The worker returns top rows and aggregates and closes its connection. The page terminates the worker.
4. Changing the selection or leaving the screen aborts obsolete jobs. Library commits, history maintenance and cross-tab updates invalidate the cache. While a local playback checkpoint arrives, an open preview can remain visible with a recalculation notice. Deletion replaces the dashboard. Recalculate explicitly bypasses the cache.

Read failures show a retry message. Invalid events are skipped. Sorting costs O(N log N) time. Transient memory scales with the retained history, current library and distinct keys. The worker reads whole stores and the existing main library still holds its own history. This is a practical limit for very large libraries. The cache keeps at most six results and persists none.

## Music actions

Top-song playback and playlist creation use up to 30 recordings after existing feedback exclusions. Overview lists show up to ten. Saving through this destination uses the local-only library path. The local mix feeds up to five leading tracks to the existing Mood Studio generator and discovery profile. It excludes the top-track list. Outside top credits additionally removes the leading ten credit names. Results can be sparse. These actions do not introduce another personalization model.

Mood Studio, Rediscover and artist exploration remain separate user actions. Artist exploration opens the existing provider search. Analytics itself has no provider dependency. The service worker caches all four new browser modules.
