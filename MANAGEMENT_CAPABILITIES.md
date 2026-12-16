# Managing published snapshots

A public link permits reading only. There is no login or email recovery. A fresh 256-bit Web Crypto secret is saved locally before publication. The server generates an independent random share ID and stores a SHA-256 digest of the encoded capability. Management checks use timingSafeEqual after format validation. Only a digest of the proposed replacement is sent during rotation.

## Device transfer

1. Open My Library → My Shares. Wait for verification to finish. Export management backup includes the verified active records loaded on screen. Check that all expected shares verified.
2. Accept the warning. PRIVATE-PlaylistBridge.pbmanagement is a separate, **unencrypted** JSON file containing origin, version and private id/token pairs. Anyone with the file can modify the included snapshots. Use encrypted storage or a password manager. Never attach the file to a public message. Keeping capabilities separate avoids accidentally distributing them with a music backup.
3. On the same site on another device, open My Shares and choose Restore management backup. Only server-verified active keys are restored. Invalid, deleted, revoked and rotated keys are skipped. Restored keys support remote edits and revocation without the source library. Local membership links are device-specific.
4. Rotate after a transfer if the original device should lose access. Replace all old backups. A replacement secret is staged locally before rotation so My Shares can check it after interruption.

Ordinary music files, links, cards and QR codes exclude management capabilities. Music backup Replace preserves the separate shareKeys store. Delete all personal data removes it after warning. Revoking or deleting does not modify local playlists. Already downloaded copies cannot be recalled. Clearing site data without a private backup can leave an active share outside your control.
