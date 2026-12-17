# Music Aura

Three recorded plays in a period unlock a local Canvas rendering. The leading start-time band sets the base hue and first word. Ties follow the same label ordering as the statistics.

| Band | Hue | Word |
| --- | ---: | --- |
| Night | 266 | Midnight |
| Morning | 36 | Golden |
| Afternoon | 176 | Ocean |
| Evening | 329 | Velvet |

Let V be distinct artist credits divided by all plays and R the within-period repeat fraction. V includes missing credits in the denominator to avoid overemphasizing sparse evidence. The second hue adds 40 + round(110V) degrees and the third adds another 60, modulo 360. The curve count parameter is 3 + round(6R). R of at least one half gives Echo. Otherwise V of at least 0.6 gives Horizon. Remaining profiles use Orbit.

A deterministic 32-bit hash combines the period start, number of plays, credit and recording counts, active days, leading band and repeats. It seeds a local linear congruential sequence for phase and particles. Three gradients, 66 layered curves and 100 points form the artwork. Identical inputs reproduce the same pattern. Different listeners can share a pattern. Fonts and antialiasing may vary across devices.

When both intervals qualify the dashboard renders the previous aura for comparison. Names and visuals are creative interpretations of listening patterns. They are unsuitable for psychological or scientific assessment.

Portrait, square and landscape exports use 1080 × 1920, 1080 × 1080 and 1200 × 630 pixels. The same renderer draws all six card types without fetching images, fonts or cover art.
