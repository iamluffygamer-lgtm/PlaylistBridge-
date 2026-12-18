# Invitation protocol

Use the current origin plus /match.html#match1= followed by unpadded base64url of the UTF-8 Match Profile JSON. The sender limits the entire URL to 1,800 characters and offers .pbmatch export above that. The receiver rejects fragments over 1,800 characters before decoding. Files have an independent 32 KiB cap.

The isolated document reads the fragment, replaces the current history entry and validates locally. Same-document hash changes are handled too. Invalid inputs can be replaced with another file. No query string, shortener, callback address, upload, tracking token or lookup table is involved.

A fragment is readable by anyone with the original link. Clipboard managers, browser extensions, synced history and messaging services may retain it. Removing it from the address bar cannot revoke copies. A reply requires a separate local preview, copy or export and user-selected delivery.
