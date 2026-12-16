# Local folders

A folder has a UUID id, revision rev, name, description, cover, ordered playlistIds, created and time in Unix milliseconds and nullable shareId. Membership is single-parent. A playlist has a folderId or is unfiled. An empty array is valid. Like the rest of the library, folders belong to this browser origin.

Use My Library → Folders → + Folder to save an empty folder, set a description or upload an image. The existing artwork pipeline crops and re-encodes uploads. Search matches names and descriptions. Sort by name, last change, creation or count. Select playlists in My Library and choose Move to folder. A blank destination unfiles them. Open a folder to adjust its order with arrows. The general library filter retains the library's own sort.

Folder details offer two confirmed deletion paths. Keep clears membership. Trash moves the playlists into recoverable trash. Trashing an individual playlist removes it from the order. Restoring appends to its surviving folder or unfiles it. Duplication makes independent playlist and occurrence IDs, preserving track order and artwork. No sharing capability transfers.

folders.js reconciles moves inside the guarded operation batch before storage.js opens its write transaction. Revision mismatches abort the batch. Remote changes signal other tabs. Reopen stale detail screens. Full replacement supplies a complete validated graph. File formats are documented in [DESIGN.md](DESIGN.md).
