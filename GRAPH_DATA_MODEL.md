# Graph data model

Song and artist nodes reference songs and artists by canonical ID. Artist IDs currently identify individual recording credits. Two credits with the same display name stay separate. Verified language appears only on trusted records. No genre or album inference. The taxonomy and existing songCategoryStats supply category nodes and song associations. Performance credits come directly from submitted metadata and may be provisional.

An eligible observation is an active, unexpired schema 2 contribution with notice 2 and applied revision equal to current revision. Ingestion checks explicit consent. Missing, blocked and conflicting songs exclude the entire observation. Graph processing uses IDs, categories and time, never receipt secrets, titles of playlists or listening data.

relationships.mjs accepts ordinary rows and returns bounded adjacency maps independent of Firestore. Sorted tuple keys count undirected edges once. Each retained direction can have a different top K cutoff. Logical edges are represented inside songNeighbors and artistNeighbors. Each includes sampled support, weighted mass, seven-day count, source appearances, destination popularity, strength, confidence, score, qualifying category IDs and evidence source. Category labels can be selected or inferred. These musical links are inferences. The containing manifest supplies generation time and version.

graphSnapshots/current maps prefixed seed IDs to immutable content hashes. It records version, correction fences, expiry, popularity medians and coverage. graphAggregationJobs/current holds the worker lease and checkpoint. No raw set membership, receipt or contributor IDs appear in public results. Old immutable records require controlled cleanup before release.
