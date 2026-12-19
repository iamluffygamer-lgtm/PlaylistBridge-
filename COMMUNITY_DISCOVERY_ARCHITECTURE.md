# Community discovery

The Community navigation button opens community.html. The browser queries GET /api/community/explore through the same Netlify handler as My Shares. The older playlists and collections routes retain group filtering. All three require active state, public visibility and listed equal to true in Firestore. The server derives listed on a validated snapshot write. There is no migration or secondary catalog. Legacy link hydration remains separate. Proposed rules deny client listing on both sharedCollections and legacy playlists.

## Reuse and boundaries

Phase 1.2 already provided token rotation, idempotency, optimistic revisions, folder previews, selective import, guarded writes, portable files, QR links and reporting. Landing adds combined playback via the existing sessionStorage player queue, an existing-folder choice for individual imports and a final revision check before writing. Related is user initiated and works on recent metadata only. Canonical /p/ and /f/ pages retain escaped title, description and social metadata. All share pages now send noindex and nofollow pending Phase 2.8.

Everyday Discovery supplies taste and exclusions. The Music Identity worker supplies local Music DNA summaries. The shared classifier supplies Mood Studio vocabulary. Match and Sessions outputs can follow the normal local save and publish path. Neither participant data nor intelligence observations enter the catalog. Graph recommendations and Intelligence ingestion remain separate from Explore. No scheduled job or live listener runs.

## Radio

Open an individual public playlist and expand Playlist radio. Each request advances the seed, checks the share revision and searches through providers.js for the seed and optionally an artist fragment or publisher tag. The existing Apple adapter limits each result set to 100. Duplicate provider identities and normalized title/artist pairs, source titles, disliked recordings and hidden artists are excluded. Close favours matching artist fragments and returns up to 10. Explore reverses that preference and returns up to 20. Text credits are ambiguous. Other artists are search results, without verified artist relationships or a claim that the listener has never heard them. Strict language filters reject unknowns. The current Apple adapter supplies no reliable language field, so strict filtering normally yields no tracks. Refining, saving, playing and exporting use the existing library and player.
