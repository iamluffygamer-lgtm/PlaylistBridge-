# Data flows

| User action | What leaves the browser |
|---|---|
| Save, reorganize, edit, like, back up, record playback locally | No sharing request. Editing can update an explicitly followed contribution. Existing online metadata, artwork and playback requests are separate. |
| Open publishing preview | Configuration request. Editing remote details also reads the selected snapshot. |
| Confirm publication | Selected playlist names, reviewed track labels, chosen palette, public title, optional public text, duration and category, visibility, operation key and bearer. |
| Browse and import | Requested share and part IDs, revisions and anonymous event types. Imported music and conflict decisions remain local. |
| Verify, rotate, update, revoke, delete | Management proof in Authorization, revision for mutations, replacement digest for rotation or user-approved replacement body for edits. |
| Copy or share | Public URL and optional public title. QR and cards render on the device. External sharing destinations receive the URL when used. |
| Enable contributions | Preference in local settings only. No upload or historical scan from this switch alone. |

Listening history, taste, notes, private descriptions, local collection IDs, provider artwork and management secrets are excluded from snapshot content. Sharing uses no persistent visitor identifiers. Netlify can process addresses and headers. The app writes keyed rate buckets, operation receipts, aggregate counts and minimal audit events. Counts are actions, not unique people. Third parties can store copies or previews. Disclosure and retention review remain necessary before public launch.

## Community contributions and discovery

Schema 2 retains a withdrawal capability locally. A separate preview permits sending original credits and selected or inferred category labels. Automatic edits require both the global preference and a followed contribution. Imported community tracks are excluded from automatic extraction. Graph refresh reuses eligible observations without contacting devices.

Seeded discovery can check feature availability. Similar Songs sends up to four song hashes and chosen filters after a click. Explorer and Journey send selected IDs. Artist affinity can request a related credit and category discovery can send the selected category. Song IDs may be reversible by catalog comparison and GET parameters may appear in logs. No private title, note, folder, history, taste or capability is required by graph queries. Private mode bypasses the graph client. See [withdrawal limitations](GRAPH_WITHDRAWAL.md).
