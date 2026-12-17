# Historical dataset audit

17 December 2026 · Offline analysis of the local legacy export

**All eleven supplied statistics were reproduced.** The unit of identity here is a normalized text label. A label, a video identifier and a verified recording represent different things. This audit establishes no confirmed recording count.

## Reconciliation

| Measure | Independent result |
| --- | ---: |
| Documents | 21,164 |
| Playlist documents | 6,716 |
| Lookup documents | 14,448 |
| Song appearances in original lists | 219,015 |
| Distinct exact video IDs | 14,126 |
| Distinct normalized playlist labels | 91,631 |
| Distinct normalized playlist sets | 3,689 |
| Additional playlist records after set comparison | 3,027 |
| Potential unordered pair observations | 2,333,756 |
| Mean playlist length | 32.610929, rounded to 32.6 |
| Playlist records exceeding 24 entries | 4,469 |

Each export member maps a collection/document path to a document. Count each array entry before normalization. Apply identity.js norm, which performs Unicode NFKC, lowercase, trim and whitespace collapse. Hash each normalized string with a label namespace, remove repeats within a playlist, sort IDs and hash the array. Sum n × (n − 1) / 2 over the resulting distinct sets. This counts possible observations, including repeated pairs across sets. It does not imply that any pair is eligible or that two labels identify different recordings.

A separate local Python check of the playlist counts produced 91,832 labels with trim and lowercase alone, 91,633 after whitespace collapse and 91,631 after including NFKC. The independent normalized set count and pair total matched the Node pipeline. Punctuation variants remain separate for counting.

## Structure and provenance

- All 6,716 playlist records carry songs, platform, views and createdAt. The 43 with an artUrls array account for the only optional field. The other 6,673 lack artwork arrays. No artwork was retrieved. Timestamps have integer seconds and nanoseconds. View counts are not listening events.
- All 14,448 lookup records carry videoId, source and createdAt. The source field reports scrape throughout. Query text resides in the document key and is already flattened. All IDs meet the 11-character syntax check. No playback, ownership, licensing or match was checked.
- There were zero field or path failures under the implemented checks. Structural validity does not establish song quality. The two collections provide no structured playlist names, languages, moods, contribution consent or withdrawal evidence. No user-level behavior was inferred.
- The platform counts are 4,065 YouTube Music, 1,517 YouTube and 1,134 Spotify. These describe the recorded platform selection.

| Raw length | Records |
| --- | ---: |
| 1–10 | 795 |
| 11–20 | 1,101 |
| 21–24 | 351 |
| 25–30 | 746 |
| 31–40 | 952 |
| 41–49 | 1,198 |
| 50 | 1,573 |

The original lengths range from 1 to 50. The concentration at 50 could reflect application limits. There is no evidence that these were complete playlists.

## Duplicate and alias analysis

Exact ordered array comparison found 2,420 extra records. Normalized set comparison found 607 more, yielding 3,027 total extras. Within lists, 399 records contained 1,010 repeated appearances. Tabs occurred in 25,000 entries and were normalized as whitespace.

There are 14,391 normalized lookup queries, including 57 additional rows under existing query keys. Eleven keys have conflicting video IDs. Across all rows, 257 video IDs have multiple distinct query labels. Filtering to passing lookup rows leaves 251 shared-video groups. Only 526 normalized queries overlap playlist labels directly. Text flattening and unresolved ordering limit this join.

The 4,066 candidate alias rows comprise 3,804 punctuation groups, 251 shared-video groups and 11 conflicts. Every row has merge disabled. Preserve exact video ID case, qualifiers and provenance. Shared IDs can reflect lookup errors, compilations or aliases. Punctuation similarity alone cannot disambiguate a recording.

## Quality review

The union contains 105,496 normalized labels. The provisional catalog holds 101,094, including 87,271 represented in playlists and 13,823 lookup-only labels. Of these, 62,817 retain both possible artist/title orders, 326 have a provisional by-syntax parse and 37,951 remain unparsed. The parser retained 2,862 version signals and 3,523 featured-credit signals. These counts overlap. Keywords may be parts of titles. The parser preserves the original normalized label and never approves a guessed artist.

| First review reason | Distinct labels | Occurrences |
| --- | ---: | ---: |
| Ambiguous separators | 1,507 | 3,915 |
| Possible compound or multiple songs | 1,238 | 2,615 |
| Link or unsafe pattern | 974 | 1,693 |
| Control or format characters | 548 | 870 |
| Overlength | 61 | 79 |
| Incomplete separator | 42 | 92 |
| Empty or symbolic | 19 | 67 |
| Existing catalog validation | 13 | 27 |
| **Total** | **4,402** | **9,358** |

Review flags affect 1,773 playlists and 42 lookup documents. Delimiters and Unicode format characters can be legitimate. The pipeline quarantines uncertainty without deleting the source. It does not split suspected compound entries into invented songs. Of 3,689 sets, 2,700 have at least one source passing these checks and 963 also meet the track limit. Passing either test confers no consent.

## Reproduce and interpret

From the v3 repository root with Node 26.12.0, use the commands below. No credentials or package installation are needed for this pipeline.

```sh
node tests/historical.mjs
node scripts/historical.mjs --dry-run
node scripts/historical.mjs
```

The CLI only reads the fixed local backup under private-data. Dry-run uses temporary SQLite storage and writes no persistent dataset files. The normal run creates an ignored prepared directory keyed by source and implementation digests. Rerun the same command to resume. Keep the input immutable during processing. A new backup, runtime version or relevant module change creates a separate generation. Use one writer per generation. The CLI accepts no database, network or approval options.

| Local file | Meaning |
| --- | --- |
| normalized-catalog.jsonl | Label ID, normalized text, appearance count, punctuation form, version and featured evidence, candidate hypotheses and verified=false |
| candidate-aliases.jsonl | Review-only group type, label or video references and merge=false |
| lookup-cache.jsonl | Source path digest, query label ID, video ID, source class, timestamp seconds and validation flag |
| playlist-observations.jsonl | Distinct set ID, sorted label IDs and all source references with platform, seconds, ordered-array digest and validation flag. Always excluded. |
| quarantined-records.jsonl | Source reference, zero-based position or −1 for document issues, reason and label ID when available |
| dataset-statistics.json | Counts, size histogram and validation totals |
| migration-preview.json | Missing evidence, disabled eligibility, graph bounds and zero live operations |
| checkpoint.sqlite | Private resume state and indexes, including review data |

A source reference is the existing catalog digest of the full path. The set layer keeps flagged references for count reconciliation. Some IDs therefore point to quarantine instead of catalog rows. Exact positions and original content can be recovered locally from the backup. Digests are linkable and should be handled as private data. No generated file belongs in Git, the static build, an external model or a public file server.
