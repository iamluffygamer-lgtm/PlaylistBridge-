# Recording and provider contracts

Playlist and folder IDs identify local collections. Each embedded track has its own occurrence UUID. Copies get fresh occurrence IDs. Liked Songs uses a recording comparison key. History has a play ID, snapshot and optional playlistId. A published share has a separately generated opaque ID.

identity.js derives a provisional canonicalId as a serialized tuple with namespace pb1, evidence type, evidence value, normalized title and artist, recording version and featured credits. Evidence preference is ISRC, Apple track ID, YouTube video ID, then album, year and duration. Normalization applies NFKC, lowercasing and whitespace folding. Qualifiers stay in the title. Different release evidence can split similar candidates. Unlabelled versions with identical evidence remain ambiguous. Never use a tuple as a Firestore path or send it as a contribution. A future registry must assign opaque server IDs after verification.

track() checks bounded title, artist, genre, language, album, featured artist strings, year, seconds, Apple decimal IDs, YouTube IDs and optional ISRC syntax. Missing year is null. Missing text is empty. No ISRC is fabricated. providerIds mirrors apple and videoId. Provenance is descriptive and untrusted. Confidence values of 0.95, 0.85, 0.6 and 0.3 reflect evidence type in the order above. These are heuristics. Imports recompute identity. Editing evidence can change this candidate ID independently of occurrence identity.

providers.js accepts named providers with search(term, signal, refresh, cache), timeout and optional memory ttl in milliseconds. Results pass track validation and canonical deduplication before local ranking. Abort signals cancel stale requests. Other providers can succeed when one times out. iTunes alone is registered, with the Phase 1 persistent cache and request pacing. Future permitted community sources must return matching track records and respect private mode.

The local contribution builder emits only apple, category, confidence and version, once per eligible ID and label per call. It requires explicit consent and excludes private sessions. No sender or offline delivery queue exists. Sharing is independent.

## Phase 1.2

Optional inputLabel retains original pasted text independently of provider results. Snapshot text follows [provider safeguards](METADATA_PROVIDER_REVIEW.md). See [the contribution handoff](PRIVACY_DATA_FLOW.md) for versioned proposal validation, deduplication and withdrawal receipts. No cloud intelligence writer is registered.
