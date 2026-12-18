# Session queue

The room stores a bounded ordered array. Each submission receives a monotonically increasing item number, contributor ordinal, pending flag, normalized version and optional ISRC. Display title and artist are required. The duplicate key combines normalized title, complete artist credit, recording version and ISRC. Version qualifiers remain significant. Credits are provisional and a missing ISRC can prevent a match.

A creation batch may contain up to 100 songs. Later submissions accept one to five. Every batch validates atomically. The default lifetime cap is 150 submitted tracks. A guest may hold at most half the queue, including pending suggestions. The active queue, current item and previous selections all participate in duplicate checks.

- Open accepts songs directly. Approval places guest suggestions after approved items. Host restricts submissions to seat 1. A member may withdraw their own upcoming items. The host may approve, reject, remove or explicitly clear.
- Host ordering permits moving approved items up one position at a time. Votes sorts descending by active vote count, then ascending item number. Rotation cycles contributor ordinals beginning after the last selected contributor. Remaining tracks retain their per-contributor order.
- A vote is an explicit desired boolean. The server removes any existing vote for that seat before optionally adding it. Pending, removed and already selected items cannot receive queue votes. A departing seat loses active votes. Selection freezes that item’s vote summary.
- Play next chooses the indicated approved item as current. Skip moves the current item to recently selected. The host still confirms selection in voting and rotation modes. This preserves manual control even when the suggested order changes.

Structural changes require the expected revision. Additions and votes instead check the current document inside a transaction, allowing independent simultaneous actions to commit. Every mutation carries a UUID and a fingerprint of the authenticated request. Exact repeats return the current projection without a second mutation. Conflicting reuse fails. Operation history is bounded by room lifetime and the revision cap.
