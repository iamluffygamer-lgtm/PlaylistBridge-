# Scalability limits and release gates

- The benchmark models many resident rooms with a bounded worker pool. It does not demonstrate hundreds of simultaneous sockets, hosted p95 latency, regional reliability or capacity under distributed abuse.
- A 90-second base interval and automatic idle cutoff trade freshness for fewer invocations. Follow cues require explicit confirmation. A quiet participant may need Refresh room. Hidden tabs do not provide live playback synchronization.
- One Firestore room document contains membership, queue, receipts and recent state. Full document reads and writes remain proportional to serialized size. Local sequencing cannot eliminate conflicts across instances. The 512 KiB bound, participant limit, revision limit and lifetime deadline remain enforced.
- Long histories can require several authorized reads on reconnect. A concurrent change can trigger a full fallback. Compression varies with metadata and hosting behavior. An unchanged response does not remove the room read.
- Prepaid slots can be lost on cold starts, eviction or minute rollover. Shared IPs may experience conservative throttling. IP rotation and malformed traffic can still consume infrastructure. The 20-request process ceiling is local. No edge-wide limit was provisioned.
- Admission is a forecast and uses UTC. Firestore resets around Pacific midnight. Unexpired rooms from earlier windows, active users, legacy clients, manual polling, other products and rejected traffic can exceed projections. No provider bill is observed or capped by the application.
- Physical expiry cleanup remains separate from logical authorization. TTL requires billing. Before any rollout, verify scheduled deletion, stale index cost, rate bucket cleanup, permission and logging controls, service terms, quota dashboards and rollback. No paid service was enabled.
- A durable live fan-out alternative needs a separately approved prototype. Test capability rotation, removed sockets, cold recovery, delivery gaps, hibernation, multi-region latency and worst-case cost. Never mirror private listening histories or full Match Profiles.

## Rollback

PB_SESSION_MANUAL=true stops automatic checks on receipt of the next server hint. PB_SESSIONS_STOP=true blocks all Sessions handlers. Restart local functions after changing configuration. Reverting the checkpoint restores the older client and handler. Clear only the static shell cache if a stale service worker persists. Keep local libraries intact. Before a mixed-version rollback, end test rooms or let them expire. Older budget counters without estimates deliberately block new admissions until UTC rollover. Live activation, production changes, billing changes and migration require separate approval.
