# PlaylistBridge 3.0 Phase 1 implementation report

**Status — release candidate for staging.** Local library workflows passed the Chromium checks below. Production acceptance remains open for live playback, provider permissions, public database rules and the wider browser matrix. Nothing was deployed.

## Changes and architecture

- Added My Library and Discover alongside the existing paste workflow. Local playlists support names, descriptions, uploaded or generated covers, folder labels, pins, filters, sort, grid/list display, duplication, merge, bulk actions and trash.
- Added a keyboard and drag editor with search, replacement matches, move, copy, removal, duplicate review, session undo/redo for track edits, autosave and playback controls. The library opens in the same document as the existing player.
- Added versioned IndexedDB, non-destructive initialization, legacy Listen Again migration, cross-tab change signals, storage estimates, persistence requests and local deletion. Embedded tracks and covers simplify atomic edits. Preferences are separate. Taste is computed locally when needed.
- Added playlist and library JSON formats, import preview, selection, name conflict handling, transactional merge and replace, CSV/text exports and conditional M3U support. Backup options include history, preferences and feedback.
- Added Liked Songs, playback sampling, history search and deletion, continue listening, retention, private listening, contextual radio, daily ranking, discovery feedback, similar artists by genre, Smart Shuffle and Smart Extend previews of up to 5, 10, 25 or 50 tracks.
- Removed automatic playlist writes, shared Firebase song caching and conversion counter writes. Both public actions preview the payload and require confirmation. Existing short links and fragment readers remain. New public link hashes are longer. Private conversions no longer create share fragments. No new analytics were added.
- Escaped text interpolations in queue, autocomplete, Community and share metadata. Restricted Instagram fetch hosts and redirects, validated music lookup inputs, added best-effort per-instance request limits and scoped shell cache cleanup to PlaylistBridge. No service credentials were added.

## Files

Created library.js, library.css, storage.js, music.js, portable.js, netlify/lib/guard.mjs, firestore.proposed.rules, tests/browser.py, tests/integration.py, tests/functions.mjs, AUDIT.md, README.md, DESIGN.md and this report.

Changed index.html, community.html, privacy.html, script.js, player.js, ui.js, os.js, share-system.js, sw.js and the seven netlify/functions handlers (feedback, instagram, itunes, odesli, reelSong, share and ytsearch). Other uploaded project files, including branding, SEO pages, manifest and routes, remain in the repository.

## Verification

Chromium 156 on Linux, Python Playwright, Node 24. The baseline included JavaScript syntax checks and a parser assertion. The final runs of both browser scripts and the Node function suite exited successfully. Browser providers were intercepted. No live credentials or public writes were used.

| Check | Observed outcome |
|---|---|
| Conversion and local UI | Passed numbered paste, Spotify links, no automatic public write, save, name, gradient choice, like/unlike, reorder, undo/redo, reload and editor width at 375 px |
| Local storage | Passed initialization, Listen Again migration, second-tab update, trash and restore, local erase, failed transaction rollback and simulated quota failure |
| Transfer | Passed full backup into a separate browser context, Liked Songs single-file round trip, conflict plan modes, malformed JSON, rejected prototype key, unsupported version and unsafe artwork rejection |
| Recommendations | Passed duplicate normalization including a Live qualifier, artist scoring and hiding, cold start, failure state, five-track preview and acceptance |
| Playback | Passed simulated buffering exclusion, positive progress, pause and private mode using a YouTube player double |
| Public flow | Passed simulated ?id hydration, canceled confirmations and one confirmed Community write. Function tests covered old short-link redirects, escaped public metadata, input bounds and rate guard |
| PWA | Passed worker registration, removal of a seeded old cache, preservation of an unrelated cache and offline library shell reload |
| Live metadata | One public Apple search for Adele returned 100 records. The production normalization and ranking code retained 71 candidates using the first record as seed. Playback availability was not established |

### Final benchmark run

One synthetic playlist per size in a fresh Chromium context. Milliseconds measured with performance.now. Encoding plus validation includes JSON serialization, Blob creation, parsing, validation and generation of new identifiers. No uploaded covers, network time, full UI rendering or mobile hardware are represented. The figures vary between runs.

| Songs | IndexedDB write | Read | Encode and validate |
|---:|---:|---:|---:|
| 100 | 1.0 | 0.6 | 2.5 |
| 1,000 | 3.0 | 1.8 | 20.9 |
| 10,000 | 47.3 | 27.9 | 180.3 |

## Remaining issues and release gates

1. Live YouTube playback, provider terms and artwork licensing require review. The inherited offscreen embed, scraping fallback and third-party lookup availability are release risks. Metadata matches may be incorrect or region restricted. No trustworthy popularity source was available for Hidden Gems.
2. Deployed Firestore rules were unavailable. The proposed rules were not deployed or emulator-tested. They restrict document structure but cannot enforce complete moderation or site-wide abuse limits. Review the legacy public collection for older automatically published content. No existing posts were removed.
3. Validate Safari, Firefox, installed mobile PWAs, screen readers, real device transfer, full browser restart, real disk exhaustion and actual worker upgrades with multiple open clients. Automated tests covered a reload and isolated browser profiles. Full live end-to-end Netlify, feedback, Instagram, ShareCard, OS media controls and SEO regressions remain unverified.
4. Playlist folders are labels and disappear when unused. Undo is scoped to editor operations. Recent playlist lookup uses the recorded name, so renames and duplicate names may affect navigation. Matching uses normalized artist and title, not audio fingerprints. Generated M3U links require a compatible player and known video IDs.
5. Browser storage is finite. Exports are readable and capped at 32 MiB. The displayed backup time records download initiation. Keep verified copies. A tab can require reopening an edited playlist after remote changes. Full collections load in memory and the existing player still renders the full queue.
6. Tests did not exhaustively cover image uploads, every sorting and bulk control, all extension sizes or every import combination. The old experimental reel-test page references absent scripts in the original archive. It was preserved as supplied.

See README.md for migration and deployment, DESIGN.md for schema, backup contract, recommendation weights, provider setup, privacy and security, and AUDIT.md for the baseline checklist.
