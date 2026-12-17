# Discovery cache and requests

Calendar keys combine feature, device-local YYYY-MM-DD and personalization switch. Weeks begin on Monday using local calendar arithmetic. Changing timezone can select another period. Returning to a retained period reuses the latest snapshot. Manual refresh bypasses provider cache and preserves older versions. Quick discovery reranks on open. Rediscover reads local data directly.

Snapshots default to 30 days with 7 and 90 day options. Reads filter expired entries. Startup and subsequent archive writes prune them. Keep the latest 120 events plus first occurrences of older period keys up to 150 entries total. Heavy use can shorten retention. Deleting discovery history clears snapshots and counters separately from hidden credits, rejected tracks and provider searches.

The iTunes adapter reuses a term for 24 hours and can fall back to results below seven days old on ordinary lookup failure. Explicit refresh reports failure. Searches share an in-flight map within a tab, start at least 3.1 seconds apart, use a nine-second network timeout and a 30-second adapter deadline. Separate tabs can issue concurrent misses. Radio reuses a reserve, returns up to ten per batch and consumes up to four terms per station. A failed search ends further station lookups. Existing graph budgets and feature flags are unchanged.

## Observed requests

Chromium with 90 synthetic results per successful search, measured at the iTunes function boundary. Playback, static assets and third-party artwork are outside these counts.

| Action | Calls |
| --- | ---: |
| New visitor loading converter | 0 |
| First general Daily | 1 |
| Reload and reopen saved Daily | 0 |
| Manual Daily refresh | 1 |
| First Weekly with different term | 1 |
| Manual Weekly refresh | 1 |
| Song of the Day with warm term | 0 |
| Replace song | 1 |
| Manual refresh with HTTP 503 | 1 |
| Offline saved Weekly | 0 |
| Radio appending ten from warm cache | 0 |

A separate injected lookup counted one cold retrieval across two ten-track batches. A personalized miss can require two terms. These measurements exclude the existing For You search when entered with a populated profile. Results depend on the local day and term overlap.
