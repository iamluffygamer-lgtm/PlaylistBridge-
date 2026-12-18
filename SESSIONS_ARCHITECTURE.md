# PlaylistBridge Sessions

## Boundaries

The shared library navigation opens /sessions.html. That page loads sessions.js on demand. Its content policy permits same-origin scripts, styles and connections. It contains no analytics, external SDK or embedded media. A separately opened player window receives a single selected song after a click.

A browser sends POST requests to /api/sessions/{room UUID}/{operation}. The existing Netlify cloud handler applies project, origin, method and concurrency controls. netlify/lib/sessions.mjs checks the local emulator flag, validates inputs and uses the existing distributed throttle and Firebase Admin connection. No browser Firestore listener or direct room write exists. The client uses its own single-attempt request wrapper because existing share requests retry automatically and expect share identifiers.

## Lifecycle

1. The host chooses a name, mode, seats, minutes, submission permissions, voting and ordering. The starting defaults are eight seats and two hours. A library playlist, selected songs or a reviewed Match mix can seed a room.
2. The client saves fresh credentials in IndexedDB before submitting. A recipient opens a fragment invitation and previews availability. Joining requires a separate action.
3. Every accepted mutation returns authoritative state. The client polls only while viewing a live room. The queue survives host disconnection until its deadline. Administrative ownership never transfers.
4. End room freezes the collection and allows member recap reads until expiry. The recap is also available before closure. Save or export before expiry. No server data can be retrieved after the deadline.
5. Cleanup deletes expired room documents separately. No recurring infrastructure is deployed.

## Reuse

The audit covered previous reports, local identity, Match, player, library, portable backup, cloud sharing and privacy contracts. Sessions reuses sharing-client.js for secure randomness and UI helpers, storage.js for guarded writes, identity.js for normalized recording metadata, music.js for local keys and ranking, reviewed Mood Studio starters, portable.js for export and aura.js for local recap images. No independent backend, provider integration, user account, graph activation or contribution service was added.

See [schema](SESSION_FIREBASE_SCHEMA.md), [capabilities](SESSION_CAPABILITIES.md), [queue](SESSION_QUEUE_ENGINE.md), [synchronization](SESSION_SYNCHRONIZATION.md), [collaboration](COLLABORATIVE_PLAYLISTS.md) and [battles](PLAYLIST_BATTLES.md).
