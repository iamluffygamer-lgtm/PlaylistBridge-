# Sharing API

Netlify maps /api/* to the cloud handler. Responses wrap JSON in data on success or a short error code on failure. Every mutation uses the configured Origin, application/json and a fresh UUID Idempotency-Key, except verify which needs no key. Use the same key, body, revision and authorization for a retry. Send secrets exclusively over HTTPS outside loopback.

| Method and route | Contract |
|---|---|
| GET /api/share/status | Configuration flags and maximum tracks. A successful response does not probe Firestore connectivity. |
| POST /api/share/{playlist,folder,collection} | Authorization Bearer with a new 32-byte browser-generated secret encoded as unpadded base64url. Returns 201 with id, revision and state. |
| GET /api/share/{id} | Current summary including aggregate counts. No track lists. |
| GET /api/share/{id}/playlists | Up to 10 ordered playlist summaries. Pass cursor from previous response and revision from summary. |
| GET /api/share/{id}/playlist/{index} | One part with name, cover, songs and revision. Use revision query parameter. Revalidated public parts support If-None-Match and 304. |
| POST /api/share/{id}/verify | Empty object and bearer. Returns owner-visible summary including revoked state. |
| PATCH /api/share/{id} | Full replacement with unchanged kind, bearer and If-Match integer revision. |
| POST /api/share/{id}/rotate-token | Empty object, current bearer, If-Match and X-Next-Digest containing the lowercase SHA-256 hex digest of the new encoded token. |
| POST /api/share/{id}/revoke | Empty object, bearer and If-Match. Removes all parts. |
| DELETE /api/share/{id} | Empty object, bearer and If-Match. Works on active or revoked entries. |
| POST /api/share/{id}/engagement | One event field with opens, imports or shares. No token. |
| POST /api/share/{id}/report | One reason field with abuse, rights or spam. No token. |
| GET /api/community/playlists or /api/community/collections | Public active entries only. Up to 12 rows. sort=recent or sort=popular. Pass the returned cursor unchanged. |
| GET /api/share/legacy/{id} | Read validated historic labels and platform from the isolated project. |

Example publication body

```json
{
  "kind": "folder",
  "name": "Weekend",
  "visibility": "unlisted",
  "publicDescription": "Two demos",
  "category": "Focus",
  "cover": "Iris",
  "durationMinutes": 7,
  "playlists": [{"name": "Drafts", "songs": ["Demo A", "Demo B"]}]
}
```

Only public and unlisted visibility are accepted. Private stays local. Public description, palette, duration and category are optional. Palette values are Auto, Iris, Lagoon and Ember. Names are limited to 200 characters, labels to 512 and descriptions to 1,000. Bounds are listed in FIREBASE_SCHEMA.md. There is no public ingestion endpoint.

Requests over 540,000 bytes for publishing or management, or 512 bytes for small events, receive 413. Invalid shape returns 400, missing authorization 401, rejected origin or key 403, missing 404, invalid method 405, stale revision or key reuse with a different payload 409, revoked or deleted 410, unsupported content type 415, missing revision 428, throttled 429, unavailable 503 and storage ceiling 507. The browser uses a 12-second attempt timeout with one transport retry. Cancellation cannot undo a committed transaction.

## Internal intelligence and graph routes

Under /api/intelligence, POST contribute accepts a schema 2 consent envelope with 1–24 original track credits. POST withdraw takes the receipt ID and bearer capability. GET status, categories and songs expose availability, vocabulary and filtered rankings.

Under /api/graph, GET status returns switches. GET similar, neighbors and categories take a lowercase 64-hex song id. Categories returns the neighborhood with supported category IDs. GET artists takes an artist credit id. POST /api/graph/journey requires exactly two distinct ids. POST /api/recommendations/extend accepts one to four distinct ids. POST uses a JSON object with an ids array, exact origin and at most 1,024 bytes. Optional filters include category, limit 1–50, confidence 0–1 and gems as the string 1. Category fallback is marked per group. Responses provide data or error under the existing cloud wrapper. Neighborhoods stop at top K. There is no traversal cursor.

States include ready, unknown, insufficient, stale, rebuilding and no-supported-path. Disabled routes return 503, invalid IDs return 400 and exhausted quotas return 429. The graph throttle allows 45 requests per address per minute. Responses use private no-store. Immutable server neighborhoods and per-request reuse avoid browser caching across withdrawal. Browser requests cancel on navigation or after 4.5 seconds each.
