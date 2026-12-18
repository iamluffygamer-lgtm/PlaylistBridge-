# Local operation and rollback

## Run the disposable test environment

From the repository root use PB_TEST_SESSIONS=1 python tests/firestore.py with Python Playwright, Chromium on PATH, a compatible Java runtime and a cached Firestore emulator. The test provisions a temporary loopback demo project and starts the local browser fixture. The fixture shuts down after the tests. Do not use private data or real credentials.

For a separate development session, use the existing local cloud environment with PB_ENV=local, PB_PROJECT=demo-playlistbridge, PB_CLOUD=true, loopback PB_ORIGIN and FIRESTORE_EMULATOR_HOST, an ephemeral PB_RATE_SECRET of at least 32 characters and no PB_ADMIN_JSON. Set PB_SESSIONS=true. The existing tests/local-api.mjs fixture binds 127.0.0.1 on port 8888. Use that origin for the fixture. Open /sessions.html in separate browser contexts. The fixture is local development tooling only.

The implementation refuses staging and production Sessions even with the feature flag. No production configuration is included. The static entry remains visible when disabled. Attempts to host or access rooms require the enabled emulator.

## Controls

PB_SESSIONS_STOP=true rejects Sessions calls. Remove PB_SESSIONS or set it to false to disable. Restart the local function process after environment changes. The following names carry the PB_SESSION_ prefix.

| Variable | Default | Meaning |
| --- | ---: | --- |
| MEMBERS | 8 | Active seats including host |
| JOINS | 32 | Lifetime memberships including host |
| QUEUE | 100 | Upcoming tracks including pending |
| TRACKS | 150 | Cumulative tracks |
| MINUTES | 240 | Hard maximum, creation form starts at 120 |
| POLL | 90 | Base seconds, configurable from 15 to 300 |
| OPERATIONS | 800 | Revision ceiling with emergency exit and moderation exceptions |
| REQUESTS | 90 | Per IP per minute |
| CREATES | 3 | Per IP per minute |
| MUTATIONS | 20 | Per seat per minute with close and leave exceptions |
| ADDS | 8 | Tracks per seat per minute after creation |
| VOTES | 15 | Queue vote changes per seat per minute |
| READ_BUDGET | 22,000 | Projected daily document reads |
| WRITE_BUDGET | 10,000 | Projected daily document writes |
| SLOW_AT | 80 | Percentage triggering slower checks for new rooms |
| MANUAL | false | Set true for manual checks after the next response |
| DAILY | 4 | Accepted creations per UTC day |

See the [Phase 2.5.1 reservation model](CLOUD_BUDGET_STRATEGY.md) for scope, capacity and rollover limitations. The existing PB_BUDGET_BYTES threshold also bounds daily reservations. Configuration outside server bounds fails closed.

## Cleanup and rollback

Stop admissions first. Keep the emulator running to run node scripts/cleanup-sessions.mjs once per batch of up to 50 expired rooms. The cleanup script refuses nonlocal configuration. The proposed rules and TTL/index files are review artifacts. No rules, indexes, timers or functions have been deployed. Discarding the disposable emulator removes its remaining test records.

To roll back the code, revert the Sessions checkpoint on v3 and refresh the service worker shell. Previously saved playlists are ordinary local records. Do not clear the entire library to remove room access. Forget local keys before removing the interface.

Any future live pilot requires separate explicit approval and code review to change the local-only guard, hosting log review, budget alerts and hard limits, verified cleanup, real-device provider and accessibility tests, abuse response planning and measured contention under expected traffic.
