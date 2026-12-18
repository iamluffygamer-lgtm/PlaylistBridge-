# Match Profile v1

A .pbmatch is a UTF-8 JSON object up to 32,768 bytes. The smallest useful starter example is

```json
{"v":1,"period":"selected","artists":["Example Band"]}
```

The required period is one of the strings 7, 30, 90, month, year, all, library or selected. Supply at least one of the first five fields below.

| Optional field | Meaning |
| --- | --- |
| artists | Up to 12 distinct credit strings |
| songs | Up to 20 objects with title and artist, optional recordingVersion and uppercase ISRC in isrc |
| genres | Up to 12 distinct label and fraction pairs |
| languages | Same structure, known language labels only in generated profiles |
| categories | Same structure with categories from classification.js |
| behavior | Listening only. Artist diversity, first observed share, replay share in that order, each in [0,1] |
| palette | Listening only. Three integer hues from 0 to 359 |

Present lists must be nonempty. Distributions use positive finite fractions summing to one within 1e-8. They represent the retained labels, so unknown and truncated labels do not contribute. Text permits up to 96 UTF-16 units, distribution labels up to 32. Credits use NFKC, lowercase and collapsed whitespace for comparison. The validator rejects unsupported fields and duplicate normalized identities. Unknown versions require a fresh compatible export.

The generator uses the DNA top lists for listening, deduplicated tracks for library and user-entered choices for selected. Behavior and palette require three local plays. No event counts, imported confidence or proof of listening are accepted. The receiver cannot verify the source or meaning of a label.
