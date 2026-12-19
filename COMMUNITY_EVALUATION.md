# Local evaluation

Synthetic data only. The static build prepared 79 tracked public assets. All 15 standalone Node runs passed with Node 26.12.0. Run node tests/NAME.mjs for catalog, community, discovery, dna, evaluate, functions, historical, hybrid, infra, match, mood, music, publishing, relationships and session-player. Module type warnings remain from the mixed CommonJS and browser module project.

All eight standalone Python browser suites passed with local Chromium and Playwright. Run python3 tests/NAME.py for browser, discovery, foundation, identity, identity-performance, integration, match and studio. The integration expectation changed to zero direct writes through the old publish button. The public HTML expectation now requires noindex.

With the local Firestore emulator jar and a compatible Java runtime, run these commands from the project root.

```sh
PB_TEST_COMMUNITY=1 python3 tests/firestore.py
PB_TEST_API=1 PB_TEST_UI=1 PB_TEST_SESSIONS=1 PB_TEST_INTEL=1 PB_TEST_INTEL_UI=1 python3 tests/firestore.py
PB_TEST_LOAD=1 python3 tests/firestore.py
```

All three runs passed. The emulator exercised proposed rules, publication, folder import, stale revisions, capability rotation, unauthorized access, caching, conditional reads after revocation, deletion, rate and storage budgets, Sessions, Intelligence and graph regression suites. The separate Sessions load run completed through 500 simulated participants.

The new community tests exercise missing listing flags, invalid metadata, combined filters, sparse results, duplicate suppression, deterministic daily and weekly rotation, overlap scoring, strict language handling, report throttling, unlisting and tied cursor pagination. The expanded sharing browser test passed at 375 × 812 with publisher tags, provider-double radio generation, portable mix export and save, bookmark reload, local genre personalization, opt-out and empty search. Existing integration covers offline shell and local library access.

No production Firebase project, external music catalog, physical mobile device, assistive technology audit or live index rollout was used. Provider and playback doubles verify integration only. See COMMUNITY_COST_ESTIMATION.md for measurement scope.
