# Cache policy

| Layer | Key and bounds | Invalidation |
| --- | --- | --- |
| Public playlist part | Project, share, part index, requested revision and metadata update time. At most 64 warm-process promises, 60 seconds. | Read current metadata and check active state, public visibility and revision every time. An edit changes the key. Revocation blocks access. Failed loads are evicted. |
| Browser conditional fetch | Existing public revision ETag with no-cache and must-revalidate | A validated 304 avoids the part read, while metadata and throttling remain. No unlisted or private cache. |
| iTunes metadata | Normalized search term truncated to 180 units in the existing IndexedDB recommendations store. Concurrent work also keys by cache permission and refresh intent. | One day normally, up to seven days after failure. Main application prunes older entries. Private no-cache requests skip persistence. Explicit refresh bypasses the old result. |
| Candidate adapters | Provider name and normalized term. Existing in-memory memo holds up to 100 entries when the adapter supplies a TTL. | Provider TTL, refresh or no-cache flag. Request timeouts and cancellation remain active. |
| Canonical song lookup | Up to 256 concurrent facts-v1 digest promises by canonical identity, including version and featured credits. | Remove on resolution or error. No new persistent cache of private track names or fetched graph results. |
| Room reads | Only identical in-flight work with the same room, secret, revision and signal. | Settlement or cancellation. No server-side room cache, persistent snapshot, shared tab data or public CDN cache. |
| Admission | At most 256 process-local prepaid slots keyed by HMAC bucket. | Same minute and same configured limit only. Slots cannot authenticate anyone. |
| Service worker | Explicit static shell version pb-shell-v3-11, including the transport and codec. | Existing activation cleanup removes prior shell versions. No private API response enters this cache. |

A public part cache hit saves one part read. The metadata read and distributed limiter still apply. Revisions protect against changed music. Metadata update timestamps add protection against stale references, at the cost of misses after engagement counters change. A cached public copy cannot revoke a file already downloaded. The cloud regression fetches the same part again and checks both conditional and unconditional access after revocation.

The Sessions state projection never includes stored digests, internal receipts or raw voter lists. A server cache of full room projections would risk mixing per-member vote flags and exposing removed seats. The browser retains only the current view until the user leaves, loses access or reaches expiry.
