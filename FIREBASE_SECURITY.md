# Sharing security review

The Admin SDK bypasses Firestore rules. The server is the authority for every mutation. Configuration rejects production context, unexpected projects, non-loopback emulator addresses and mismatched staging identities. Client requests cannot select a project. The static build copies only tracked browser files into dist.

The proposed rules allow direct reads of active public metadata, bounded public queries, legacy reads and the historic stats read. They deny all new direct writes, including counters. Unlisted metadata, every playlist part, manager digests, audit records, reports, budgets, rate buckets, operation receipts and future intelligence data require server access. The new proposal also denies legacy writes. Retiring existing browser writes on production requires a coordinated cutover before any rules change.

Mutation requests require the configured Origin and JSON. Cross-origin requests receive no CORS permission. Origin checks are browser safeguards. Authorization depends on the capability. Shape allowlists reject extra keys, prototype keys, arbitrary artwork URLs, unsupported events and oversized input. HTML escapes dynamic metadata and uses a restrictive content security policy. Private, revoked and missing views are no-store and noindex. Public track responses require revalidation against current state and revision.

Rate limiting uses Firestore transactions shared across instances and an HMAC of action and the trusted Netlify address header. Per minute limits are 240 reads, 10 creates, 45 management checks or edits, 60 engagement events and 5 reports. The 20-operation concurrency ceiling is per process. Each attempted bucket transaction costs reads even after exhaustion. Deploy edge request and concurrency limits before public use. Verify edge header replacement, redact Authorization and request bodies in infrastructure logs, and monitor failed operations, contention and spend. Raw counts are manipulable. Reports are stored for later review.

Remaining risks include same-origin script access to local keys, unencrypted capability files, forwarding unlisted links, cached copies outside our control, shared-IP throttling and hot documents. Server code never logs request headers, keys or raw database errors. Test operator logging independently before rollout.

## Graph boundary

The proposed catch-all denies browser reads and writes to raw observations, graph jobs, manifests, budgets and neighborhoods. Admin handlers require isolated configuration, origin checks, bounded inputs and a distributed rate bucket. Operator tooling runs outside public functions. An accountless client can falsify labels and vary sets. Suppression, support gates and spending limits cannot establish independent humans. A moderation process and abuse review remain required.
