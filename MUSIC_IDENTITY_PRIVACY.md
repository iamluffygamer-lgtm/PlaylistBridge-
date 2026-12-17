# Music Identity privacy

The dashboard reads existing local stores on demand. Its summaries, personality scores, milestone checks and images stay in memory. It does not create a cloud profile, tracking identifier, Firebase session, contribution, remote comparison link or historical-data import. Existing song playback, artist discovery and sharing remain separate user actions.

Private listening and disabled history both block logging. Privacy changes stop the current logging session. Writes check the preferences revision. Clearing listening history rotates that revision in the same transaction as clearing events, which prevents older pending writes from restoring erased sessions. Cross-tab notifications invalidate derived views and refresh settings. Previously retained plays remain visible during private listening until deleted. Explicit library edits can still change library counts. The personalization switch controls recommendation signals separately from this user-opened analysis.

Use Listening history to delete individual entries, Clear listening history to erase playback evidence, and Privacy settings to pause recording or set retention. Clearing playback evidence does not remove ordinary playlists, likes, downloaded images or backups. A later restore containing history can reconstruct derived results.

## Backups

The existing version 2 portable library format carries an optional boolean completed field. Older history without this field stays unknown. Explicitly private rows are filtered from both export and import. Playlist-only files and backups omitting history cannot recreate plays. History-inclusive backups can reproduce measured seconds, session dates, recording counts and available final statuses. Playlist context also depends on restored playlist references and titles. Timezone, date of analysis, history merge choices and later edits can change the result.

## Cards

The preview offers plays, recording count, measured time and active days. Only plays and recording count start checked. The card always identifies the selected type, period and website, with artwork when available. Aura and personality cards include the creative label. Artwork itself reflects coarse behavior. No artist or song names, playlist titles, event timestamps, management secrets or device IDs are passed to the canvas as card text.

PNG export uses a local object URL. Native file sharing appears only when the browser reports support and requires a separate button press. Recipients and other apps may retain copies. This feature provides no server-side revocation of exported images. Review the preview before sharing.
