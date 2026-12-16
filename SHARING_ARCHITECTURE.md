# Accountless sharing

## Audit and trust boundaries

Phase 1 stored libraries in IndexedDB, normalized pasted lines in share-system.js and wrote a confirmed, deterministic public link under playlists. Community posts and counters also used the browser SDK. The legacy Netlify share handler rendered metadata then redirected to ?id=. Those IDs were never ownership evidence. Phase 1.1 introduced guarded folder operations, file validation and publishing contracts without a live service.

Phase 1.2 keeps legacy production code on the existing site hostnames. Off those hosts the old buttons start a local save and legacy reads use the configured isolated API. A new s_ prefix distinguishes 192-bit random snapshot IDs from historic hexadecimal hashes. New writes always use the cloud function. Neither local save nor edit calls it.

## Publication

1. Open My Library and choose Share playlist, Share folder, Share selected or Share selected folders. Multiple folders flatten into an ordered list with duplicate playlist IDs removed. One folder retains its manual order.
2. Review the names, actual text, optional public description, optional duration, public category and palette. Supply your own labels for provider-only entries. Private is the initial state. Public allows discovery. Anyone with an unlisted URL can open it.
3. Confirmation prepares a local pending request with a fresh private capability and retry ID. The server checks the environment, origin, method, size, distributed limits, shape, revision and storage budget. The Admin SDK writes all pieces and a receipt in one transaction. The device converts the pending record into a managed share only after confirmation.
4. My Shares verifies keys, compares local revisions, shows raw counters and offers preview, metadata edits, deliberate content refresh, rotation, revocation and deletion. Updates keep the URL. No background synchronization occurs. Editing public details loads the existing remote content, so unpublished local changes stay local.

## Reading and recovery

Netlify rewrites /p/* and /f/* to the metadata function and /api/* to cloud.mjs. Landing HTML uses escaped text and a same-origin branding image. The recipient loads metadata, pages of summaries and then only requested track lists. Import reconstructs a version 2 file locally, previews conflicts and reuses parse, plan, reconcile and guarded IndexedDB writes. Reimporting with Keep both creates a duplicate. The recipient receives no keys.

The service worker caches the local shell and no cloud data. A lost response can be retried from My Shares for 47 hours against a 48-hour receipt. Cancel stops waiting and may leave a committed snapshot. Never forget an uncertain pending request before recovery. A stale revision requires reopening My Shares.
