# Release checks

Production is disabled. These checks do not authorize deploying, pushing or changing a production project.

- [x] Run the seven baseline suites and the new Admin API and two-profile suites locally.
- [x] Verify schema upgrades, local saves, provider failure, public/unlisted access, revocation, interruption recovery, capability rotation and key-free public exports in isolated fixtures.
- [x] Build the static allowlist and keep credentials, SDK dependencies and server code outside dist.
- [ ] Follow FIREBASE_STAGING_SETUP.md with a separate project. Confirm function bundling, rewrites, trusted proxy header replacement, pinned origin, TLS, service identity, denial tests, TTL and indexes.
- [ ] Check that logs, monitoring and errors redact authorization, private headers and bodies. Review third-party scripts with access to the app origin.
- [ ] Verify actual legacy links, social previews, WhatsApp, native share and downloaded QR scanning. Confirm no unlisted links are in sitemaps and conditional requests fail after revocation.
- [ ] Test Safari, Firefox, iOS standalone, Android installed, keyboard and screen readers. Check short viewports, quotas and upgrade with old tabs open.
- [ ] Verify keyless lookup and fallback and real visible playback. Complete provider retention, attribution, redistribution, privacy and licensing review.
- [ ] Run concurrency tests, tune address quotas and storage budget, configure edge protection and billing alerts, and assign moderation ownership.
- [ ] Coordinate legacy writer retirement separately. Verify recovery and rollback. Obtain explicit approval before any production enablement, migration or rules change.

## Phase 1.4 release gates

- Keep all PB_GRAPH flags off outside isolated tests. Verify staging credentials, proposed rules, index exemptions, quotas, kill switches, cleanup and retention before any rollout.
- Validate graph consistency and correction races. Review provider permissions and moderation, measure representative quality, set up scheduling and alerts, and resolve [capacity limits](GRAPH_COST_ESTIMATION.md).
- Keep Journey and Explorer experimental until query costs, mobile usability and evidence quality have independent review.
