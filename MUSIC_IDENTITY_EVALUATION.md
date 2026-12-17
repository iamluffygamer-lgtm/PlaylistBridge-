# Music Identity evaluation

17 December 2026 · Local synthetic fixtures

## Timings

| Synthetic events | Node analysis median | Offline Chromium median |
| ---: | ---: | ---: |
| 1,000 | 1.81 ms | 11.3 ms |
| 10,000 | 15.71 ms | 44.0 ms |
| 50,000 | 71.41 ms | 206.4 ms |

Run node tests/dna.mjs for the in-memory benchmark. It creates events ten minutes apart with a repeating pool of 3,000 titles and 500 artist labels. The reported figure is the median of five runs after a warm-up. The yearly view scans all events to establish first appearances before aggregating the selected and previous year.

Run Python tests/identity-performance.py with Playwright and Chromium for the browser measurements. The test installs the service worker, goes offline, reloads, inserts synthetic records and times three uncached yearly requests per size. It includes worker startup, read-only IndexedDB snapshot, calculation and message return. It verifies a subsequent cache hit. Data seeding, dashboard layout and PNG rendering are excluded. These measurements do not predict physical phone performance, high-cardinality catalogs or very large artwork-heavy libraries.

## Checks performed

- Node fixtures verified local boundaries through both US daylight-saving transitions, separate saved and liked counts, duplicate sessions, unknown fields, recording versions, invalid and private events, repeated plays, streaks, history comparison, deterministic aura parameters, personality thresholds and ties, summary redaction, backup restoration and private-row filtering.
- tests/identity.py exercised browser navigation, empty history, archive selection, all six card types at all three dimensions, selected statistics, PNG download, native file-share invocation using a test double, exclusion of synthetic secret names, and width checks at 390, 768 and 1,280 pixels. It observed no application provider requests while calculating results. A second tab changed privacy settings and cleared history. The dashboard invalidated its cache and removed the old card.
- tests/integration.py exercised the actual player event handler with a video player double. The ended event preserved measured seconds below catalog duration. Pauses, buffering, private sessions and the new offline shell passed.
- The wider regression suites passed. The previously observed transient cloud rate-limit assertion did not recur in this phase. No assertion or backend limit was relaxed.

## Remaining review

Check native file sharing and image framing on physical devices, keyboard and screen-reader use, travel across timezones, real provider state transitions and memory pressure with large restored libraries. Compare reported activity against a controlled listening session. Artistic labels and personality thresholds have no clinical or listener-preference validation.
