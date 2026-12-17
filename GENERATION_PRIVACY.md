# Mood Studio privacy and storage

Interpretation, selection, exclusions, local playlist-title classification, taste ranking, preview edits and naming run in the browser. The prompt is never used as a request body or a search query. There is no LLM call. Generation does not require an account. No historical data, capability, private note, folder name, complete playlist or profile is a candidate-service input.

| Action | Data boundary |
| --- | --- |
| Local generation | No provider search. Existing artwork URLs may load when displayed. |
| Optional Apple suggestions | Up to two displayed terms through the existing Netlify function. Terms come from genre choices, selected seed credits, reviewed editorial credits, fixed style mappings or the separate online artist field. Keep personal information out of that field. |
| Optional community suggestions | A category identifier. When graph recommendations are enabled, up to four sampled song IDs and existing request filters. Private mode skips both community paths. IDs are linkable. |
| Playback | Existing keyless video lookup and embedded player. A catalog entry does not establish that the returned video matches. |
| Save | The existing local playlist form. Both creation and append skip automatic follow updates on this operation. Subsequent ordinary editor actions retain their existing consent rules. |
| Share or contribute | Separate actions in the library. Use the existing preview and eligibility checks. An editorial or provider suggestion alone does not create an independently supplied contribution. |

## Local persistence

The existing IndexedDB settings store holds mood-v1 with revision, presets, history and retention days. No schema migration. Presets are explicit saves. Generation history defaults off. Enable 7, 30 or 90 days under Saved presets and generation history. The latest 20 retained entries are visible. Startup and saves prune old entries. Delete one entry, clear history or set retention to Off. Private listening and disabled listening history prevent new preview records. Explicit local saves remain available. Private mode also skips provider cache writes and Studio pool reuse.

Presets and history can contain interpreted artist names, song references, exclusions and selected tracks. A parser mistake can preserve a personal phrase in one of those fields. Review the visible filters before saving. The original prompt and the name editor's description are omitted. History includes result rows, source explanations, date and generation settings. Online opt-ins reset on reopen. A preference revision guard prevents committing a stale generation after another tab changes privacy settings. Concurrent edits to Studio storage may require reopening the view.

Anyone with access to the browser profile may see retained data. Portable backups and secure shares continue to use ordinary saved playlist contracts. They do not include the Studio workspace, presets, original prompts or generation history. The existing full personal-data deletion clears the settings store.
