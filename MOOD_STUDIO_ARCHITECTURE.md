# Mood Studio architecture

Open **Discover → Mood Studio** or use My Library and the empty creation form. The playlist editor and Daily Mixes also pass selected tracks directly. The existing homepage, converter and playback UI remain in place.

## Request and preview

1. studio.js presents quick mood, activity, context, language and count controls. Interpret fills the same controls from a local description. The mixer, stages, seeds, exclusions, optional network sources and presets use disclosure panels.
2. classification.js returns a version 1 Studio interpretation using the existing version 2 category taxonomy. Studio requests do not change the contribution contract.
3. mood.js builds a bounded candidate pool, checks exclusions and metadata, then calls music.js rank. It uses discovery.js taste and allowed, the shared recording key and the existing provider adapters. Each preview row retains its source, reason and stage.
4. Refinement reserves locked and unaffected recording keys across stages. A partial replacement excludes the previous set and retains an original when its slot lacks a replacement. Incompatible retained songs stop the change. Moving a song stays within its stage. A ten-step in-memory undo stack holds earlier previews.
5. The existing library form saves a new playlist or appends after explicit destination selection. It retains duplicate review, revision guards and folder handling. Studio suppresses the contribution-follow hook on this save. Titles, artwork, exports, playback, likes, radio, Smart Shuffle, Smart Extend, sharing and eligible contributions use existing library components. The saved playlist contains ordinary tracks. Preview reasons and locks stay with Studio.

## Sources and budgets

Local candidates include 78 editorial references, up to 100 selected tracks, bounded playlist samples, up to 120 library tracks and 80 recent discovery tracks. Daily Mixes reuse the latest archived pool and existing cluster function. Full taste computation still depends on library size.

External sources default off. Apple searches use at most two distinct normalized terms through providers.js, with at most 100 rows per term. The existing adapter shares in-flight calls, paces starts by 3.1 seconds, applies a nine-second network timeout and a 30-second provider deadline. Its 24-hour cache can fall back to entries younger than seven days on ordinary failures.

Community suggestions reuse the intelligence client's filtered ranking adapter for one primary category, up to 25 rows. With selected seeds the existing graph status gate can allow one sampled extension request and an optional related-artist request. Graph rows are capped at 50. Shared graph requests have 4.5-second timeouts. There is no graph activation or per-track network loop.

A single successful online pool may be reused in the current view for 30 seconds when personalization is enabled and private listening is off. Reuse depends on normalized terms, selected seed identities, category and preference revision. Changes to controls issue no network requests. Cancellation, navigation and newer requests abort stale work. Unavailable optional sources can leave a first preview with local candidates. Failed refinements retain the preceding preview.

## Starter collection maintenance

mood-starters.js is an independently authored selection of title and artist references. It has no provider catalog import, audio, artwork or historical records. The editorial permission marker records the origin of this material. It cannot grant rights for outside sources.

For a future collection, review provenance and metadata permissions separately before adding any rows. Pass a reviewed version 1 pack through reviewedCollection with source, permission and rows containing song, tags and voice. The current validator only accepts original editorial references. Extend its permission allowlist only after review. It uses track validation, checks duplicate keys and taxonomy membership and attaches provenance and playback status. Keep each new pack covered by tests and increment its version when changing the contract.
