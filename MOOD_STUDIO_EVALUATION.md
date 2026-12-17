# Evaluation · 17 December 2026

Run node tests/mood.mjs from the repository root. The checked-in corpus includes English, Hindi, Hinglish and Marathi, Devanagari numerals, negative clauses, multiple categories, a transition and an unsupported description. Run tests/studio.py with Python Playwright and Chromium for the isolated mobile browser workflow.

## Observed offline coverage

| Measurement | Local result |
| --- | ---: |
| Exact expected category set, language and count | 20/20 |
| Supported requests with at least one result | 19/19 |
| Returned tracks / requested slots | 256/370 (69.2%) |
| Within-playlist duplicate recording keys | 0/256 |
| Distinct artist credit strings summed per playlist | 244/256 (95.3%) |
| Applicable language, voice or example excluded-artist violations | 0 |
| Rows without a matching editorial tag in this corpus | 0 |
| Generated BPM, energy or valence fields | 0/256 |
| Failed locked-row or unaffected-stage assertions | 0 |

These are deterministic checks on the implementation's own fixtures. Category matching compares annotations, not perceived emotional quality. Artist credit strings can contain collaborations. Missing metadata is allowed outside strict filters. Zero unsupported audio fields does not validate the correctness of every editorial credit. The unsupported request is excluded from fill measurements. Other assertions cover contradictory descriptions, ambiguous titles, recording variants, unknown language, irrelevant provider rows, sparse community results, cancellation and disabled graph behavior.

## Synthetic provider timing

Each run injects one search returning 100 synthetic Pop tracks. The test doubles the returned pool before ranking to challenge deduplication. The table reports median local time over five runs after one warm-up, including construction of the synthetic rows, filtering, scoring and selection. It excludes transport, browser rendering, playback and provider pacing.

| Requested and returned | Median ms | Injected searches per run |
| ---: | ---: | ---: |
| 10 | 1.77 | 1 |
| 30 | 1.52 | 1 |
| 50 | 1.52 | 1 |
| 100 | 1.54 | 1 |

The 390 px browser test measured zero searches for the local ten-song generation and one intercepted iTunes search for 100 results with online suggestions enabled. Its payload used only the genre term pop and the provider limit. A separate check confirmed the personal phrase was absent from stored history. The normal two-term path can be substantially slower than these measurements. The synthetic full-length result does not predict live provider relevance or availability.

## Manual listening checklist

- Review the interpreted tags, artist and version exclusions with speakers of each supported language. Record incorrect translations and unresolved references.
- For short and long playlists, listen to the opening, middle and closing tracks. Check intended recording, vocal status, language, mood fit and any regional playback failure.
- Compare a local mix with general genre suggestions enabled. Ask whether source explanations make the weaker evidence clear.
- Check whether each journey stage feels distinct, including missing and short stages. Check that replacement leaves locked songs and other stages intact.
- Try a sparse library, private listening, personalization off and a flaky connection. Check screen-reader announcements, focus after editing, physical mobile controls and recovery from a failed search.
- Verify exported and shared playlists on a second device using approved test content. Confirm no prompt, hidden preferences or private notes accompany the playlist.

No listener satisfaction, real-world intent accuracy or live playback success is inferred from these results.
