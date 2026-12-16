# Readiness audit on v3

Phase 1.3 was partially committed at 47ddffa. Checkpoint 34523ff preserves the remaining client, rankings, operator and tests after a full local baseline. Catalog, music, functions, publishing, browser, foundation, integration, Firestore rules, cloud, intelligence, intelligence UI and sharing passed including identity variants, duplicate locks, withdrawals, worker races, rebuild and filtered rank queries. Production scheduling, retention, provider approval and staging remain open.

## Existing integration points

- identity.js distinguishes recording versions and evidence namespaces. catalog.mjs hashes contributor facts and separates artist credits per recording. Names alone cannot resolve artist identity. classification.js supplies the controlled taxonomy.
- intelligence-client.js extracts up to 24 original labels, excludes shared/community material and stores private capabilities in IndexedDB. contributions.js retains the older association contract. intelligence.mjs enforces schema 2 consent, canonical set locks, rate and daily limits. Receipts control replacement and withdrawal. aggregate.mjs applies reversible checkpoints. rankings.mjs guards snapshots with revision fences and expiry.
- The Netlify cloud handler checks environment, origin and distributed request limits. Proposed rules deny unlisted collections. Existing composite indexes serve sharing. Graph work can use point reads and single field ordering.
- library.js coordinates local storage, privacy switches, player and discovery. providers.js handles fallback and cancellation. music.js ranks locally with taste, exclusions and artist diversity. Keep provider data separate from graph inputs and playback independent.
