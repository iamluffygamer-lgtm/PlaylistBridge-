# PlaylistBridge 3.0 · Phase 1.2

**Your music. Your rules.** No accounts. No lock-in. Your personal library stays with you.

Paste one song per line on Home, choose a platform and generate links. Choose **Save to Library** to keep the results in the current browser. Pick a name, folder, description and cover. Use **Fix** for incorrect matches. Use arrows or drag in playlist order with no search filter. Use the checkboxes to move multiple songs. Changes to song order save automatically. Smart Extend previews available matches before adding them.

Open **My Library → Folders** to organize playlists. In a configured test environment choose **Share playlist**, **Share folder** or **Share selected**. Review the snapshot before publishing. Public shares appear in Community. Anyone with an unlisted link can read it. Older public posts remain public.

Open **My Library → My Shares** for updates, rotation, revocation and [private key transfer](MANAGEMENT_CAPABILITIES.md). Ordinary music backups exclude management keys. Contribution preferences are independent and intelligence uploads are disabled.

See the [Phase 1.2 report](PHASE_1_2_UPGRADE_REPORT.md) and [migration guide](MIGRATION_GUIDE.md). Production publishing through the new API is disabled.

## Migration and recovery

1. Keep the same HTTPS origin to retain existing browser data. Close older installed tabs when updating. The first launch copies an existing Listen Again session into a playlist once. Raw legacy names stay intact. The previous localStorage entry remains available to Home.
2. Open My Library → Privacy & storage → Full backup. Verify that the .pblibrary file downloaded. Keep it somewhere private. It is readable JSON. Backup options can omit listening history, taste or settings.
3. On a new device, choose My Library → Import, select or drop the file, then review counts, names and conflicts. Merge keeps current settings. Replace clears the destination, including trash. Use Back up first before confirming replacement.
4. Check the restored songs, folders, likes and history before clearing the old browser. Storage may be evicted, especially in private browsing. Persistent storage requests may be declined. Files above 32 MiB require smaller selections. Avoid large cover files.

## Development

Use Node 22 or newer. Run npm ci and npm run build in a Git checkout. Netlify serves dist and bundles netlify/functions separately. A static server such as python -m http.server 4173 --directory dist supports local features only. Follow [isolated setup](FIREBASE_STAGING_SETUP.md) to use the emulator and Netlify Dev. Keep credentials out of browser assets and use synthetic records. See [release gates](DEPLOYMENT_CHECKLIST.md) and [rollback](ROLLBACK_PLAN.md).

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
PB_TEST_API=1 PB_TEST_UI=1 python tests/firestore.py
```

The browser tests serve loopback HTTP, intercept external requests and use fresh profiles. They do not post to Firestore or require real music accounts. See AUDIT.md for the original regression checklist, DESIGN.md for data flows and formats, and PHASE_1_2_UPGRADE_REPORT.md for evidence and release limitations.
