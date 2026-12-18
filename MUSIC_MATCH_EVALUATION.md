# Music Match evaluation

18 December 2026, synthetic fixtures on the local development machine. Run node tests/match.mjs and Python Playwright tests/match.py with Chromium on PATH.

| Operation | Observed mean |
| --- | ---: |
| Encode 20 tracks and 12 artists, 500 iterations | 0.023 ms |
| Decode the same payload, 500 iterations | 0.035 ms |
| Parse a 32,768-byte file, 500 iterations | 0.014 ms |
| Pair of five-track profiles, 1,000 iterations | 0.003 ms |
| Ten unordered pairs across five profiles, 100 iterations | 0.097 ms |
| Five-person mix, 20 iterations | 2.991 ms |
| Card redraw across three sizes, 15 iterations | 1.73 ms |

Node 26.12 ran the first six measurements. Group inputs each had 20 distinct titles and 12 artists. Mix generation included editorial starters and no local library. The boundary file used valid JSON padded with whitespace, so this measures input size rather than maximum schema complexity. The next byte is rejected. Invitation fragments beyond 1,800 characters are rejected.

Headless Chromium used a 375 × 800 viewport. Redraw measured synchronous Canvas calls without optional artwork or PNG encoding. One run measured 1,011 ms, 2.1 ms and 2.8 ms respectively for portrait, landscape and square PNG conversion. First portrait conversion varied from single-digit milliseconds to about a second during testing. These timings include browser scheduling. They are local observations without a device performance guarantee.

## Automated checks

- Node verified exact, disjoint, partial, sparse, missing, mismatched-period and variant cases, symmetry, behavior and distribution weights, Aura independence, private event exclusion, group rotation, diversity, locks, filters, Taste Swap, file limits, round trips and malformed input rejection.
- Two isolated Chromium contexts used a clipboard double. The sender exported a real file and link. The recipient opened the link, went offline, compared, rendered all sizes, explicitly copied a reciprocal link and reopened a snapshot. Request assertions checked the receiving page for only local GETs without bodies, queries, fragments, profile markers or API paths. The sender was also checked for profile markers and API calls after navigation.
- Further checks covered file transfer, unsupported version, malicious filename, duplicate import, same-device comparison, deletion, history invalidation, offline worker projection, Aura rendering, locking, regeneration and a five-song local save.
- Existing Node suites passed for catalog, music, functions, publishing, relationships, hybrid, evaluate, discovery, historical, mood and dna. Existing browser suites passed for identity, identity-performance, browser, foundation, integration, discovery and studio. The disposable Firestore run passed with PB_TEST_API, PB_TEST_INTEL, PB_TEST_INTEL_UI and PB_TEST_UI enabled.

No real delivery, provider availability, native OS share sheet, physical phone, production traffic or engagement outcome was tested. The browser test uses controlled routing and offline mode. It is not a general audit of extensions, deployed headers or other software.
