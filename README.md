# PlaylistBridge 3.0 · Phase 1.1

**Your music. Your rules.** No accounts. No lock-in. Your personal library stays with you.

Paste one song per line on Home, choose a platform and generate links. Choose **Save to Library** to keep the results in the current browser. Pick a name, folder, description and cover. Use **Fix** for incorrect matches. Use arrows or drag in playlist order with no search filter. Use the checkboxes to move multiple songs. Changes to song order save automatically. Smart Extend previews available matches before adding them.

**Create public link** and **Publish to Community** both put data in a publicly readable Firestore collection after confirmation. Local saves do neither. Older public posts do not become private after this upgrade.

Open **My Library → Folders** to create, rename, duplicate, organize or export folders. Use **Move to folder** with selected playlists. Choose **Privacy & storage** to manage the optional contribution preference. The upgrade sends no contributions.

Read the [migration guide](MIGRATION_GUIDE.md) before upgrading. See the [implementation report](PHASE_1_1_UPGRADE_REPORT.md) for verification and rollout limits.

## Migration and recovery

1. Keep the same HTTPS origin to retain existing browser data. Close older installed tabs when updating. The first launch copies an existing Listen Again session into a playlist once. Raw legacy names stay intact. The previous localStorage entry remains available to Home.
2. Open My Library → Privacy & storage → Full backup. Verify that the .pblibrary file downloaded. Keep it somewhere private. It is readable JSON. Backup options can omit listening history, taste or settings.
3. On a new device, choose My Library → Import, select or drop the file, then review counts, names and conflicts. Merge keeps current settings. Replace clears the destination, including trash. Use Back up first before confirming replacement.
4. Check the restored songs, folders, likes and history before clearing the old browser. Storage may be evicted, especially in private browsing. Persistent storage requests may be declined. Files above 32 MiB require smaller selections. Avoid large cover files.

## Develop and deploy

No frontend build or runtime package install is required. Serve the repository root with Netlify CLI using `netlify dev` for functions and redirects. A static server such as `python -m http.server 4173` supports the local interface but cannot run the music functions. Use localhost or HTTPS for secure browser APIs.

Deploy the repository root as the Netlify publish directory with Node 22 or newer. Keep netlify.toml, _redirects, sw.js and all HTML entry points at the same paths. Use a separate staging Firebase project by replacing the public project config in index.html and community.html and the project and canonical URLs in netlify/functions/share.js. Review firestore.proposed.rules before deploying any database changes. Configure edge quotas and check provider permissions as described in DESIGN.md. The original production Firebase references remain in the supplied project. Do not test publishing against live data.

Before rollout, test /, /community.html, an existing /p/ link, ?id=, a legacy fragment, the SEO routes and installed PWA updates. Increment CACHE_NAME in sw.js on every shell release. Close old tabs to activate the waiting worker. For rollback restore the prior static release with a fresh cache key and preserve IndexedDB. The original legacy code auto-publishes, so do not restore that behavior.

## Tests

Use Python 3 with Playwright and a Chromium executable named chromium on PATH. From the repository root run the following commands.

```sh
python -m pip install playwright
python tests/browser.py
python tests/integration.py
python tests/foundation.py
node tests/functions.mjs
node tests/music.mjs
node tests/publishing.mjs
# Requires the cached Firestore emulator JAR and compatible Java
python tests/firestore.py
```

The browser tests serve loopback HTTP, intercept external requests and use fresh profiles. They do not post to Firestore or require real music accounts. See AUDIT.md for the original regression checklist, DESIGN.md for data flows and formats, and PHASE_1_IMPLEMENTATION_REPORT.md for evidence and release limitations.
