# Transport decision · 18 December 2026

**Keep the optimized Netlify and Firestore path for the emulator pilot.** If measured demand requires frequent live delivery, prototype one hibernating Durable Object per room in an independently approved development environment. No provider was provisioned. All options require an operator account for managed hosting. Participants can remain accountless if the server authenticates short-lived room capabilities.

## Option A · Optimized Firestore polling

The existing function checks credentials and reads a single bounded room. Transactional votes, operation receipts and reconnection snapshots remain together. Polling is easy to monitor and pause. Inactive rooms need manual refresh and live latency is deliberately high. Cross-instance contention and per-request reads remain. Lock-in is moderate because document transactions and Admin SDK semantics are specific to Firestore.

[Firestore’s published free quota](https://firebase.google.com/docs/firestore/quotas) includes 50,000 daily reads, 20,000 writes and 20,000 deletes. [Google Cloud pricing](https://cloud.google.com/firestore/pricing) lists example Iowa default rates of $0.03, $0.09 and $0.01 per 100,000 respective operations beyond applicable allowances. Region, edition, indexes, storage and egress matter. [Netlify pricing](https://www.netlify.com/pricing/) separately meters requests, bandwidth and compute. See the [capacity model](CLOUD_BUDGET_STRATEGY.md).

A live pilot would need an approved [Firestore project and database](https://firebase.google.com/docs/firestore/quickstart), restricted server credentials, Netlify site and function configuration, trusted origin, rate secret, reviewed rules and cleanup. The current local-only guard prevents deployment as a live transport. Review [Firebase terms](https://firebase.google.com/terms) and the [Netlify self-serve agreement](https://www.netlify.com/pdf/self-serve-subscription-agreement.pdf) for the operator’s plan.

## Option B · Firebase Realtime Database

[Firebase pricing](https://firebase.google.com/pricing) lists Spark at 100 simultaneous connections, 1 GB stored and 10 GB downloaded per month. Blaze lists 200,000 connections per database, a storage allowance followed by $5/GB and a daily download allowance followed by $1/GB. [Database limits](https://firebase.google.com/docs/database/usage/limits) count browser connections individually. With four connected devices per room, reserving 20% of Spark connections leaves at most 20 rooms before tabs, gateways or reconnects.

Listeners can deliver small ordered changes, but initial synchronization, fan-out and reconnect downloads cost bandwidth. [Realtime Database rules](https://firebase.google.com/docs/database/security) would need a trusted identity mechanism or an authenticated server relay. An invite must never grant direct database writes. With no anonymous Firebase sign-in, a relay needs persistent hosting, authorization renewal and immediate removal propagation. A migration would require a database instance, regional configuration, server credentials, rules, new tests and operational ownership. Firebase lock-in increases. If selected, move temporary state entirely and retain Firestore for durable publications. Do not mirror full rooms.

## Option C · Cloudflare Workers and Durable Objects

One object per room can sequence operations and fan out authorized changes via WebSockets. Keep credentials, expiry, revision and bounded receipts in the object’s SQLite storage. Revalidate sockets on reconnect, evict removed members and use alarms plus logical expiry. Hibernation requires reconstructing connection context after eviction. A busy room still has one coordinating instance. Geographic placement affects latency.

[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) lists 100,000 requests daily and 10 ms CPU per invocation on Free. [Object pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) separately lists 100,000 requests and 13,000 GB-seconds daily, five million row reads and 100,000 row writes daily, and 5 GB total storage. Free objects require SQLite. [Per-object limits](https://developers.cloudflare.com/durable-objects/platform/limits/) include 1 GB on Free. Paid object overages include $0.15 per million requests and $12.50 per million GB-seconds after included amounts. A socket opening counts as a request. Incoming messages use 20:1 request billing and outgoing WebSocket messages have no request charge. Storage and duration still matter.

A continuously awake 128 MiB object for two hours consumes approximately 900 GB-seconds. With a 50% reserve, seven such rooms could consume the modeled daily duration allowance. Successful hibernation changes this substantially. Measure it before choosing. [Deployment](https://developers.cloudflare.com/durable-objects/get-started/) requires a Cloudflare account, Worker project, class binding, SQLite migration, server secrets and reviewed routes. Vendor lock-in is high for hibernation, alarms and storage. Review the [Cloudflare agreement](https://www.cloudflare.com/terms/).

## Option D · Supabase Realtime and WebRTC

[Supabase Realtime pricing](https://supabase.com/docs/guides/realtime/pricing) includes two million messages and 200 peak connections on Free. Pro includes five million and 500, with overages of $2.50 per million messages and $10 per thousand peak connections. [Free throughput](https://supabase.com/docs/guides/realtime/quotas) is 100 messages per second. Four devices and 20% headroom give 40 rooms by connection count alone. The [plan page](https://supabase.com/pricing) notes free project pausing after inactivity. Message fan-out, reconnect bursts, database and egress quotas remain separate.

A Supabase project needs private channels, server-signed scoped tokens, [authorization policies](https://supabase.com/docs/guides/realtime/authorization), atomic state transitions, disconnect handling and a reconnection snapshot. Postgres is portable, while channel authorization and delivery semantics add platform coupling. Review the [terms](https://supabase.com/terms). This is more migration work than the current pilot needs.

WebRTC data channels avoid a proprietary room protocol but require signaling, peer negotiation and often [TURN relaying](https://webrtc.org/getting-started/turn-server). Eight participants can require 28 peer pairs. A host leaving or peers disagreeing cannot resolve authoritative votes without a server. A relay could also expose network information or incur bandwidth costs. WebRTC has no universal hosted quota or price. A chosen signaling and relay operator would need credentials, capacity planning and its own terms review. Never relay audio.

## Decision gates

Pricing is a point-in-time reference. Account-specific plans and acceptable-use restrictions must be checked before any rollout. No automatic upgrades, rotating accounts or quota-driven project switching. Approval is required for any hosted prototype, provider migration, billing change or production activation.
