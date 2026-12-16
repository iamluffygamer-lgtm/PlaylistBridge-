# Local and staging setup

Use Node 22 or newer in a Git checkout. Run npm ci and npm run build. The static output is dist. Run netlify dev from the root with an independently provisioned Netlify CLI and a local Firestore emulator for project demo-playlistbridge. Use the precise configured origin and port. Keep local environment files outside dist.

| Variable | Use |
|---|---|
| PB_ENV | local or staging. Production is rejected. |
| PB_ORIGIN | Exact origin, no trailing slash. Local accepts HTTP localhost or 127.0.0.1 with port. Staging requires HTTPS. |
| PB_PROJECT | Local requires demo-playlistbridge. Staging requires playlistbridge-stg- followed by 1–11 lowercase letters, digits or hyphens. |
| FIRESTORE_EMULATOR_HOST | Local requires 127.0.0.1 and a port, without scheme. Unset in staging. |
| PB_ADMIN_JSON | Unset locally. Staging only, complete JSON for a dedicated service account belonging to PB_PROJECT. Restrict to Functions runtime. |
| PB_RATE_SECRET | Separate random secret of at least 32 characters, identical across instances. Generate privately per environment. |
| PB_CLOUD | Only true enables the new API. Missing or false disables it. |
| PB_PUBLISH | Only true permits creation and PATCH. Leave false until ready. Revocation and deletion remain possible when the API is on. |
| PB_MAX_TRACKS | Optional integer 1–25,000. Default 2,500. |
| PB_BUDGET_BYTES | Optional positive integer for active input bytes. Default 52,428,800. |
| YOUTUBE_API_KEY | Restricted server-side YouTube Data API key for new video searches. Missing key returns 503. |
| CONTEXT, URL | Netlify-provided runtime values. Production context disables the new API. The legacy metadata handler uses these for the existing production origin. |

Copy .env.example only into a private environment. Do not use production credentials. For local testing, set both flags true and generate a new rate secret. Start the emulator with firestore.proposed.rules. The automated route below supplies temporary local settings and a disposable project instead.

## Repeatable test setup

Install Python Playwright and compatible Chromium. Cache a compatible Firestore emulator JAR in ~/.cache/firebase/emulators and set JAVA to a compatible Java executable if needed. Run the seven commands in README, or include both new suites with the following command in place of the final rules-only test.

    PB_TEST_API=1 PB_TEST_UI=1 python3 tests/firestore.py

The harness starts a disposable loopback emulator and a Node adapter on 127.0.0.1 port 8888. It calls the actual handlers. It does not exercise Netlify routing or provisioning.

## Staging steps still required

1. Create a separate test-only project and native Firestore database. Provision a dedicated service identity with only required entity read, create, update, delete and transaction permissions. Keep rules administration separate.
2. Review and apply the proposed rules and indexes only in staging. Wait for composite indexes. Configure TTL from FIREBASE_SCHEMA.md, monitoring, billing alerts, rate controls and log redaction.
3. Use an isolated non-production preview with a fixed origin. Set scoped secrets and non-secret configuration above. Verify a deliberate bad environment returns 503. Verify legacy data is synthetic.
4. Enable cloud reads, then publishing for test traffic. Verify redirect paths, edge header handling, error pages, conditional responses, revocation and playback on real devices. Disable publishing after testing. Production enablement requires separate code review and explicit approval.
