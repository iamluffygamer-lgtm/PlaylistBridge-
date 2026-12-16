# Upgrading from Phase 1

1. Before updating, export a full library backup and verify it outside the browser. Restore any trash you want included. Keep the original browser profile and HTTPS origin. Close other tabs and installed app windows.
2. On startup the browser opens PlaylistBridgeDB version 4. IndexedDB upgrades existing stores in place, creates folders and adds missing time indexes. A transaction scans playlists, trash, likes and history. Each distinct nonblank legacy folder label gets a UUID. Initial active order follows the playlist cursor since labels had no manual order. Trashed items retain a reference without appearing as members. Legacy history labels remain searchable without inferring IDs.
3. Check playlist counts, covers, empty folders, likes, history and trash. Rename a playlist and check new plays under History. Export a new full backup. A v2 backup cannot be read by the Phase 1 app.
4. For transfer, import v1 or v2 JSON through My Library → Import. Preview names and counts. Skip reuses matching folders and skips matching playlists. Keep both suffixes conflicts. Overwrite updates matching data and preserves unrelated folder members. Replace is restricted to library files and clears the destination including trash. Check selections before confirming. Contribution consent is excluded from files and resets on replacement.

A blocked upgrade needs old tabs closed and a reload. If quota or an upgrade request fails, retain the profile, free unrelated space and retry. IndexedDB aborts failed upgrade transactions. Do not delete the database. Once upgraded, the older bundle cannot open schema 4. For rollback use a separate profile with the Phase 1 bundle and the pre-upgrade backup. Preserve newer changes separately. The shell key is pb-shell-v3-3.

## Phase 1.1 to Phase 1.2

Opening version 3 data at version 4 adds shareKeys and missing indexes without running the earlier folder migration again. No songs are published. Ordinary backup schema 2 is unchanged. The optional inputLabel retains original pasted text for reviewed shares. Use [separate key transfer](MANAGEMENT_CAPABILITIES.md) for ownership. Music Replace preserves shareKeys. Read [rollback instructions](ROLLBACK_PLAN.md) before changing builds.
