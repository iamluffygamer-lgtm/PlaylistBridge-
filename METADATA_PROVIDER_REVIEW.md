# Provider data boundaries

Cloud publication accepts reviewed text, user-selected styling and optional user-entered estimated minutes. It excludes service IDs, provider-derived durations, fetched artwork, album fields, ISRC, audio and private notes. For new pasted songs the original input label is retained locally. A provider-only track lacking that label needs user-supplied share text. The server cannot independently establish rights to arbitrary submitted text.

| Provider | Local use and retention | Cloud, attribution and commercial-use decision |
|---|---|---|
| Apple iTunes Search | Song, artist, genre, artwork URL, album, year, duration and ID. Discovery freshness is one day with fallback up to seven days. Saved records may persist until local deletion. | No metadata or artwork redistribution assumed. [Apple Search API](https://performance-partners.apple.com/search-api) limits promotional content and describes linking requirements. Verify local caching, saved metadata, commercial terms and attribution before release. |
| YouTube | Invidious or YouTube search HTML supplies a candidate video ID. The queue caches matches in memory. Older library files and local history can contain video IDs. | No video data, audio or artwork in snapshots. Use the visible branded player and normal controls. Review persisted IDs and refresh or deletion requirements under [developer policies](https://developers.google.com/youtube/terms/developer-policies). Commercial authorization is unverified. |
| Spotify and YouTube Music | User-selected search URLs built from labels. No catalog credentials or new provider cache. | External destinations retain their own branding. No artwork or catalog reuse rights assumed. |
| song.link / Odesli | The existing converter resolves platform URLs. No new durable server cache. | Link targets only. No cloud reuse. Retention, attribution and commercial permissions remain unverified. |
| Instagram / reel lookup | Existing user-triggered embed and lookup paths are outside snapshot publishing. | No shared provider data or artwork. Review provider conditions separately before any reuse. |

Keyless search tries the three configured Invidious instances in order, then checks YouTube search HTML. Each request has a timeout. Results may be unavailable, region-restricted or unsuitable for embedding. Review automated search permissions before production use. The visible player pauses on hidden tabs. Verify actual playback against the [IFrame requirements](https://developers.google.com/youtube/iframe_api_reference).
