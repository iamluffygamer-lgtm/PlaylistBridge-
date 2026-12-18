# Temporary room privacy

A preview sends the invitation capability to the local session endpoint. Joining shares an optional label and establishes a temporary seat. Other members can see the roster, ordinary contributions, vote totals, selection cues and retained results. They can keep screenshots or save independent copies. A nickname is optional. Avoid personal information in song labels or themes.

The backend holds room settings, approved and proposed tracks, temporary membership, votes and operation metadata. It receives no raw personal listening history, Match Profile, compatibility result, Music DNA, playlist notes, management backup, precise location or library dump. The existing rate limiter uses the trusted connection IP to derive an HMAC counter key. Transport infrastructure can see request metadata.

The isolated Sessions page sends no analytics and does not register users. The invitation is readable by its holders. Browser history, clipboard and messaging apps may retain copies. Membership keys remain in browser storage until forgotten or local expiry cleanup. Live room views stay in memory. Reconnecting requires the server.

Local likes and playlist saves require clicks. Neither action records another person’s seat in local playback history. Opening the independent player may send the chosen music terms to existing providers. Existing private listening and history settings still govern recording on that device. Joining or voting does not enroll anyone in Music Intelligence.

The server denies reads and mutations at expiry. Physical storage may persist until cleanup. The local emulator script or an approved future cleanup policy must remove expired records. Exported playlists, downloaded images and copies made by friends are outside room revocation.
