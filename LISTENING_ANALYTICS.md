# Listening calculations

## Evidence

A session must have a nonempty string ID, a bounded title, a nonnegative safe integer timestamp within the supported date range and finite measured seconds from 1 through 86,400. Private, future or malformed rows are excluded. Session IDs identify checkpoints. The largest measured duration wins for a duplicate ID, with a confirmed ending preferred on a tie. Remaining ties use the first retained row. Sorting uses start time and ID.

The player samples position about once a second while the matching video reports playing and logging is permitted. It adds only positive deltas below 2.5 seconds between consecutive valid samples. Initial buffering, pauses and large seeks contribute no estimate. Playback speed, short seeks and throttled tabs can affect this position-based measure. Session totals are summed, then floored for display. Overlapping sessions may count separately. No catalog duration is substituted.

An ended signal finalizes completed=true. Other explicit finalizations write false. Checkpoints and legacy rows can have no final status. An ending does not prove every second was heard. Confirmed endings use the number of explicit final statuses as their denominator. Skip counts include only explicit true flags from the player. They carry no inference of dislike.

## Denominators

Let N be eligible sessions in the selected interval. A single event is sufficient for counts. Empty denominators display unknown. Top rows use descending event counts with label order for ties. A recording uses music.js key, including applicable version distinctions and ISRC. Artist grouping uses the full credited string after NFKC, case and whitespace normalization. Names and collaborations are provisional.

| Measure | Calculation |
| --- | --- |
| Library and likes | Distinct recording keys in each current collection, independent of N. A track can appear in both. |
| Recording diversity | Distinct recordings divided by N |
| Artist diversity | Distinct credits divided by events with a nonempty credit |
| Replays in period | N minus distinct recordings. Most replayed uses the leading count minus one. |
| New recordings or artists | Count whose earliest retained event falls in the period. Examples show up to five in chronological order. |
| Returning recordings | N minus first-observed recordings |
| Familiar credit plays | Credited events minus first-observed credits |
| Frequency | N divided by active local dates |
| Streak | Longest consecutive sequence of active calendar dates within the selection. Date labels are converted to day ordinals to avoid DST-hour effects. |
| Time pattern | Event starts in local six-hour bands beginning at 00, 06, 12 and 18. Each band uses N for shares. |
| Genre and language | Count known nonempty normalized labels. Coverage is known rows divided by N. Missing values remain unknown. |
| Playlist context | Apply the existing classifier to the current title of a playlist referenced by the event. Count each returned category once per associated play. Coverage counts tagged events over N. Multiple tags may overlap. |

Context labels can change when a playlist is renamed or deleted. They describe playlist associations. No recording emotion, audio characteristic or psychological state is measured. Imported saved tracks never enter N. Explicitly restored listening history can enter N.
