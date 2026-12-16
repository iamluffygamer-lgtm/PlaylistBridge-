# Data flows

| User action | What leaves the browser |
|---|---|
| Save, reorganize, edit, like, back up, record playback locally | No sharing or intelligence request. Existing online metadata, artwork and playback requests are separate. |
| Open publishing preview | Configuration request. Editing remote details also reads the selected snapshot. |
| Confirm publication | Selected playlist names, reviewed track labels, chosen palette, public title, optional public text, duration and category, visibility, operation key and bearer. |
| Browse and import | Requested share and part IDs, revisions and anonymous event types. Imported music and conflict decisions remain local. |
| Verify, rotate, update, revoke, delete | Management proof in Authorization, revision for mutations, replacement digest for rotation or user-approved replacement body for edits. |
| Copy or share | Public URL and optional public title. QR and cards render on the device. External sharing destinations receive the URL when used. |
| Enable contributions | Preference in local settings only. No dispatcher, queue, upload or automatic historical scan. |

Listening history, taste, notes, private descriptions, local collection IDs, provider artwork and management secrets are excluded from snapshot content. Sharing uses no persistent visitor identifiers. Netlify can process addresses and headers. The app writes keyed rate buckets, operation receipts, aggregate counts and minimal audit events. Counts are actions, not unique people. Third parties can store copies or previews. Disclosure and retention review remain necessary before public launch.

## Phase 1.3 handoff

The dormant contribution-contract module requires consent true, version 1 and 1–100 allowlisted associations. It maps provider references to apple plus the decimal ID, uses the strongest confidence per reference/category, sorts the set and hashes its serialization. The fingerprint can serve as an idempotency key. A separate receipt generator returns a private withdrawal capability and a server-side digest. This contract cannot prove consent on a hostile client. Next phase needs consent UX review, permitted reference verification, separate distributed limits, receipt persistence, withdrawal and abuse controls. No aggregation or graph is active.
