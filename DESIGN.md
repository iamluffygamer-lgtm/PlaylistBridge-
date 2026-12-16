# Architecture and operations

## Integration

The existing static application remains the entry point. script.js owns paste parsing, artist mode, platform state and generation. It resolves four songs at a time, renders them in input order through ui.js and notifies library.js. The latter loads as a native module, uses DOM nodes for imported text and uses portable.js for file transfer. The library is a same-document view so the player stays mounted. Player.init accepts a local queue with optional video IDs. os.js still owns media keys and service worker registration. ShareCard generates images locally. The public share-system module and the Community listener remain distinct from storage.

## IndexedDB schema and reliability

PlaylistBridgeDB version 4 uses string id keys and a nonunique time index per store. Upgrade creates missing stores and indexes without dropping data. Schema mismatch fails closed. Each saved playlist embeds its ordered track metadata, folder ID and cover to make a single-record edit atomic. A track occurrence has a random UUID independent of its normalized duplicate key. Liked tracks use that duplicate key as the primary key. Duplicate comparison retains qualifiers such as Live, Remix and Cover. Identically named recordings without version labels cannot always be distinguished.

| Store | Value |
|---|---|
| shareKeys | Device-local pending and verified capabilities, excluded from ordinary backups |
| folders | See [folder architecture](FOLDER_ARCHITECTURE.md) for ordered membership and revisions |
| playlists | Name, notes, folder ID, pin, cover, creation and modification times, revision and ordered tracks |
| trash | Deleted playlist snapshots until restored or erased |
| likedTracks | Recording key including normalized title, artist and available version or ISRC evidence |
| listeningHistory | One row per observed play, track snapshot, playlist ID or unresolved legacy name, time, observed seconds, position, total length, replay and skip flags |
| settings | prefs holds controls, feedback, explicit preferences, reminder interval and download date. legacy marks the one-time migration |
| recommendations | Query-keyed metadata and retrieval time. Search results expire after one day with fallback for up to seven days |

storage.js batches writes under one transaction. The promise resolves on completion. An invalid write or stale guarded revision aborts the transaction. Ordinary editor writes compare playlist revisions. Import replacement explicitly supersedes the destination. Avoid editing concurrently during restore. BroadcastChannel pb3 announces affected stores, with a localStorage signal fallback. Open editors may require reopening after a remote edit. History retention uses the time index on startup and on policy change. Playlists and likes load in memory. The editor renders sixty songs per page increment. No remote copy is available for recovery.

## Portable format version 2

UTF-8 JSON, maximum 32 MiB. The envelope has format (pbplaylist, pbfolder or pblibrary), version (2), exported (Unix ms), folders and playlists (arrays). A pbplaylist has one playlist and optionally its containing folder. A pbfolder has exactly one folder and all its members, including zero. Folder playlistIds are the sole portable membership source. Each reference must resolve once at most. A pblibrary also has likes, history and preferences, which can be empty. Playlist fields are title (1–200 characters), description (0–2000), id, optional pin, created, time, cover and tracks. Cover values are Auto, Iris, Lagoon, Ember or an embedded JPEG data URL. Upload JPEG, WebP or PNG up to 5 MiB and 4096 pixels per side. The browser decodes, square crops and re-encodes to at most 512 pixels. Imported JPEG covers are re-encoded.

See [recording fields](MUSIC_DATA_CONTRACT.md) for additional metadata. Track fields include occurrence id, title, artist, genre, language, image (Apple artwork HTTPS or empty), duration in seconds, apple (decimal track ID), videoId (11-character YouTube ID when available) and time. Order follows array position. History entries add track, time, playlistId, legacy playlist label, seconds, position, length, skip and replay. Portable preferences include artists, genres, accepted, hidden, disliked, days, remind, list, off, noHistory and private. Version 1 remains readable. Version 2 preserves IDs on full restore, remaps collisions on merge and regenerates revisions. Consent stays local. No audio, tokens, cache or trash are exported. CSV and text are one-way exports. M3U includes only known YouTube watch links for players that support them.

The importer constructs allowed fields, rejects prototype keys and unsupported versions, previews counts, and supports name-based skip, overwrite or suffixing. Merge deduplicates likes by recording key and history by timestamp plus recording. Use Replace to restore backed-up preferences. Files are unencrypted. The application can observe download initiation but cannot verify the browser completed a disk write.

## Ranking and provider configuration

music.js builds artist, genre and language maps in memory. Default contributions are seed 8, explicit 6, like 5, accepted 4, replay 3, play 2, saved 1 and skip −4. Play contributions decay by 1/(1 + age in 30-day units). Genre and language multipliers are 0.45 and 0.2. Daily ordering uses a date-based deterministic perturbation. Greedy ranking divides by one plus prior appearances of that artist. It suppresses hidden and rejected matches, exact duplicates and known library tracks during personalization. Context searches use seed artists and genres. Similar Artists requires shared genre metadata. Smart Shuffle mixes a shuffled queue with ranked additions. Popularity is not available, so there is no Hidden Gems claim.

providers.js coordinates candidate requests. Apple iTunes Search supplies metadata via the existing Netlify POST handler. No API key is required. The discovery client serializes calls at least 3.1 seconds apart per tab, coalesces pending terms, aborts stale screens, and times out after nine seconds. It requests up to 100 songs per term. The converter and autocomplete have separate request paths. The provider budget is shared in production. Per-instance Netlify guards are not global rate limits. Configure an aggregate upstream budget and monitor throttling before scaling.

Apple's [archived Search API documentation](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/Searching.html) describes approximately 20 calls per minute subject to change. Check [Apple's terms](https://www.apple.com/legal/internet-services/itunes/) and applicable artwork, linking, retention and promotional-use permissions before production distribution. The availability test does not establish a license. No Apple audio previews are copied. Video lookup tries Invidious instances and falls back to YouTube search HTML without an API key. The single visible player pauses in hidden tabs. See [provider safeguards](METADATA_PROVIDER_REVIEW.md). song.link resolves Apple URLs for the original Play All feature. Optional Instagram oEmbed uses INSTAGRAM_ACCESS_TOKEN only on the server. The original feedback relay remains configured in netlify/functions/feedback.js.

## Privacy, security and analytics

The browser stores private collections. The legacy flow and the new optional sharing API are described in [sharing architecture](SHARING_ARCHITECTURE.md) and [privacy data flows](PRIVACY_DATA_FLOW.md). A legacy global count is read without incrementing it. No new analytics beacons or behavioral events were introduced. No sign-in, personal server database or LLM was added. Listen Again uses localStorage. History records positive media-time deltas under 2.5 seconds only when the expected video reports PLAYING. It checkpoints near playback start, at roughly ten-second intervals, and on state changes. Completion is observed seconds divided by length, capped at 100%. Background throttling and abrupt closes can undercount. Private listening suppresses new history, Listen Again and discovery cache writes. An intentional save or like still persists.

Network use includes external scripts, fonts, Apple artwork and autocomplete, Netlify search and playback lookups, YouTube embeds and optional feedback. Individual search terms, IP addresses and requested artwork can reveal interests to their providers. Browser history, external service records, exported files and prior public posts are outside the local erase operation. The service worker caches a fixed same-origin shell only.

The proposed rules deny direct mutations and restrict new collection access. Review [security](FIREBASE_SECURITY.md) before any environment change.
