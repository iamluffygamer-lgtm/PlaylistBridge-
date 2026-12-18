# State and playback synchronization

## Transport

Phase 2.5.1 starts automatic checks at 90 seconds, backs off on unchanged responses and stops for inactive or paused rooms. The server can request manual refresh. See [transport details](SESSION_TRANSPORT_ARCHITECTURE.md) for negotiated snapshots, history pages, cancellation and fallback. Every state check still requires an authorized room read.

The page permits one in-flight request and uses a 12-second timeout. Hidden pages stop scheduling polls. Visibility and reconnection trigger a refresh. Leaving the interface aborts requests and cancels timers. Closure and expiry stop polling. Cached in-memory state is marked stale after disconnection. No writes are queued for later replay. A reload needs a connection for authoritative room data.

Direct Firestore listeners would require a new client authorization model or expose private fields. A persistent socket relay requires additional hosting, connection management and fan-out. Revision polling fits the existing handler and bounded emulator pilot. Its measured costs preclude assuming economical large-scale live operation. See [updated cost model](CLOUD_BUDGET_STRATEGY.md).

## Cues and local playback

The host records intended play or pause, position in seconds, server update time and cue revision. The suggested position is the last position plus nonnegative elapsed server seconds when playing. Network latency, provider resolution, buffering and version differences make this approximate.

Follow host announces changed cues. Join listening opens the selected song from the beginning. Resync manually opens it at the estimated position. Remote cues never start, seek or resume a participant’s player. Pause locally turns off following. Leave following detaches local listening from room cues. The local player has its own controls. A hidden room tab suspends polling, so return to Sessions to check for changes.

session-player.js uses same-origin, window-bound messages. The player receives only title, artist, version and starting offset. The existing keyless lookup and visible YouTube iframe resolve playback independently. A hidden or undersized player cannot start a Sessions load. Buffering, blocked playback and missing matches are surfaced where the player reports them. Confirm the version manually. If unavailable, use another selection or continue collaborating without audio.

The review used YouTube’s [required player functionality](https://developers.google.com/youtube/terms/required-minimum-functionality) and [IFrame API events](https://developers.google.com/youtube/iframe_api_reference). There is no audio transport, remote player control, extraction or guarantee of synchronized playback.
