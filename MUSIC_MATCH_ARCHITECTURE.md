# Music Match architecture

The library navigation used by Discover, Music Identity and My Library opens /match.html. The collection landing page links there too. This separate entry point loads match-view.js on demand and avoids the main document’s third-party scripts. sw.js caches it with the existing local modules. First use requires the shell or a connection.

## Data flow

1. The page takes an invitation fragment out of the address bar and opens the existing PlaylistBridgeDB. File selection uses the same public contract. Imports remain in memory.
2. A starter uses typed artist credits and an optional dictionary category. A library profile uses distinct liked and saved tracks in local order. These are selections, with no inference of play frequency. For listening periods, profileFor runs the existing Music Identity worker. New requests abort obsolete analysis.
3. match.js projects an allowlisted subset. The internal summary includes time bands and does not supply recording identities. It remains local. Only the user’s reviewed profile can produce a reciprocal link or file.
4. Comparison runs synchronously on small lists. The discovery layer uses music.rank, discovery.allowed, Mood Studio constraints and editorial starters. The graph client and online retrieval adapters have no Match request path.
5. aura.js supplies the same card, artwork, size and PNG functions as Music Identity. Palette hues are sorted and sampled at equal intervals to create a deterministic combined palette. Curves use a fixed loop count and a hue-derived seed.
6. The player uses the existing shared queue handoff. Portable playlist downloads use pack and saveFile. Saved mixes can enter the existing explicit sharing flow in My Library.

The settings record match-v1 carries a revision and at most ten snapshots. Writes use revision guards. Library change notifications invalidate analysis and refresh local data. A restored browser page reloads to avoid stale history. Invalid saved rows are skipped. No database schema migration or cloud changes are required.
