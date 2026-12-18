# Session capabilities

The room UUID provides routing. Each secret comes from 32 Web Crypto random bytes encoded as 43 base64url characters. The server stores SHA-256 of the room ID, a separator and the secret. Comparison uses fixed-length digest buffers. Possession grants the corresponding authority.

| Secret | Granted authority |
| --- | --- |
| Invitation | Preview availability and establish a fresh seat |
| Host | Seat 1 plus settings, moderation, selection, cues, rotation and closure |
| Participant | Read this room, permitted contributions, own removals, votes and voluntary leave |

The invitation uses /sessions.html#room1.UUID.invitation. The landing page removes the fragment. API calls use Authorization and, for create, join or rotation, X-Session-Next. No secret is placed in a query. QR, clipboard and native sharing contain the invitation only. WhatsApp uses copy and paste to keep secrets out of service query parameters.

The browser uses a dedicated session-v1 record in the existing IndexedDB settings store with revision checks. Keeping it separate from shareKeys prevents accidental inclusion in the management export. A host retains the current invitation for sharing. A joining browser stores its independent participant secret. Host and participant credentials are saved before the network call. After an interrupted response, reconnect and check server state before retrying. If creation or joining never committed, forget the unusable local record before starting again.

Rotation stages a new secret and request UUID locally. The server returns the last accepted rotation UUID only to the host. A full refresh resolves pending changes. Prior invitations cannot create new seats. Removal invalidates a seat and strips active votes. Someone holding a still-valid invitation could request a new seat with a new key. Rotate or lock invitations when removing an abusive participant.

Forgetting access, clearing storage or losing the device may permanently lose control. An unexpired local credential is readable by anyone controlling the browser profile or same-origin scripts. Local records are pruned when the Sessions lobby opens after expiry. There is no account recovery or host transfer.
