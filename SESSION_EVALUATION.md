# Sessions evaluation

18 December 2026 · Synthetic fixtures · Loopback only

## Method

Run node tests/session-player.mjs for controlled player messaging. Use PB_TEST_SESSIONS=1 python tests/firestore.py to start a disposable Firestore emulator, exercise direct access denial, run tests/sessions.mjs against the actual cloud handler and run tests/sessions.py against the local API fixture. The browser test uses separate Chromium contexts with 375 × 812 viewports. External requests are blocked and media lookup and playback are doubled. No real user data is required.

## Results

| Area | Observed outcome |
| --- | --- |
| Authorization | Invalid and invite-only mutations rejected. A guest could not close the room or remove the host. Kicked and departed credentials lost access. |
| Creation and recovery | Repeated create and join requests returned one room and one seat per request. Fresh keys were stored before submission. A browser test let rotation commit, discarded its HTTP response and confirmed recovery of a different active invitation. |
| Concurrency | Parallel guest submissions and votes survived. Reusing an operation UUID with different content failed. A stale close after guest departure failed until the host refreshed. |
| Queue | Approval, move, unauthorized removal, vote undo, duplicate detection, live version separation, fair rotation, vote ties, selection, skip and clear confirmation passed. A full 100-song queue rejected another song. |
| Boundaries | Invalid text and extra URL fields failed. Seat, duration, daily budget, mutation limits, disabled default, stop switch and logical expiry passed. One artificially expired room was deleted by the cleanup batch. |
| Battle | Verified after the core run. Wrong count, duplicate entry, early ballot, self vote and repeat vote failed. Equal totals resolved by submission order. |
| Browser | Host refreshed after a guest suggestion. Approval, voting, reconnection, stale offline status, recap, local save and portable export passed. The guest did not change the host’s private playlist. |
| Privacy | A synthetic Match seed containing extra private fields was projected before creation. The captured API requests excluded the marker, unrelated library title and query parameters. Direct reads and writes to the temporary namespace failed. |
| Player | Explicit handoff produced a visible minimum-size iframe with a controlled double. Browser pause reached the player. The message test covered an unavailable result, cleared pending requests and no automatic restart after opt-out. |

The initial standalone core verification passed before Battle code was introduced. The final integrated emulator test passed with the additional rotation interruption and player checks. Operation instrumentation measured four reads and four writes at creation, two reads and two writes for an accepted mutation and two reads and one write for an unchanged poll. See [cost estimates](SESSION_COST_ESTIMATION.md) for scope and extrapolation.

## Regression coverage

- Node passed catalog, music, functions, publishing, relationships, hybrid, evaluate, discovery, historical, mood, dna and match, plus the new player double.
- Existing Chromium suites passed identity, identity-performance, browser, foundation, integration, discovery, studio and match.
- The combined Firebase emulator run passed sessions, security rules, cloud, intelligence, graph, intelligence UI and sharing with all five test flags enabled.
- npm run build prepared 75 tracked public assets. The backend, scripts and tests stayed outside the static build.

## Limits

Two browser contexts do not establish real-device reliability. No live provider playback, native messaging, screen reader certification, production logging, hosted TTL timing, sustained load or billing measurement was attempted. Network disconnects can leave the outcome of a mutation unknown until refresh. Browser-local key loss has no recovery service. The current feature guard deliberately prevents live activation.
