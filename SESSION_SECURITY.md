# Session security review

The public handler accepts only same-origin POST JSON under the sessions route. It rejects unexpected request fields, invalid UUIDs, malformed bearer secrets, unsupported operations, oversized bodies and extra query parameters other than the Netlify route rewrite. The body ceiling is 49,152 bytes. Text rejects control characters, markup delimiters and common address or URL separators. Titles allow 120 units, artists 96, versions 40, room names 60 and labels 24. No participant-supplied media URL is fetched. The UI creates text nodes and the shared player escapes display titles.

The server checks local configuration before room access. A distributed HMAC-derived IP bucket limits well-formed requests, with a separate creation bucket. Per-seat counters live in the transaction. The host cannot bypass the queue, storage or lifetime caps. The daily creation document reserves a conservative 512 KiB per admitted creation against the configured byte threshold. It does not measure actual project-wide usage. Invalid requests can still consume function calls and reads. There is no guaranteed global spending cutoff.

A single authoritative transaction prevents lost votes, partial batches and contradictory membership changes. Compare-and-set checks reject stale structural edits. Membership checks run even when returning an earlier operation result. The exception is the information-free acknowledgment of an already completed leave. Closing prevents new changes. Hard expiry precedes result lookup. No direct browser access to the room, budget or operation history is permitted.

## Threats that remain

An invitation is transferable. One person can obtain multiple seats if they have multiple devices or reset storage. A host can remove members and choose songs. A leaked host secret grants those rights until expiry. Nicknames cannot establish identity. Rate limiting cannot prevent distributed denial of service. A stolen device or compromised origin can expose local keys.

The application does not log authorization values. Before deployment, independently verify reverse proxy, function, trace and exception redaction for Authorization, X-Session-Next and request bodies. No public deployment or offensive testing took place.
