# Searching public shares

The proposed Firestore indexes combine state, visibility, listed and optionally group with descending createdAt or updatedAt. Document ID descending breaks cursor ties. Fetch 13 summaries, expose 12 and use the twelfth timestamp and ID for the next startAfter. An update during paging can move a record. Refresh to restart. Deployment and live index provisioning are outside this phase.

Search is case-insensitive substring matching of title, creator and publisher tags. Type, activity, mood, language, genre, inclusive track range and UTC date lower bound combine locally. The query never transmits typed searches. A 220 ms debounce cancels pending typing work, generation checks discard stale results and AbortController cancels superseded network requests. Load more suppresses concurrent requests. Retry restarts the window.

At most 120 shares are loaded, including for saved, related-interest and weekly views. Older bookmarks can fall outside the window. There is no full-text service, typo correction or global result count. Updated starts a separate window. Refresh and filter changes after one minute can reset pagination.
