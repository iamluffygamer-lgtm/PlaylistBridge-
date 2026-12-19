# Measured Community costs

Run PB_TEST_COMMUNITY=1 python3 tests/firestore.py on a disposable emulator. The fixture uses one playlist with two text entries. Instrumented transaction calls count gets, sets, creates, updates and deletes. Queries count returned documents including lookahead. Bytes are actual UTF-8 handler request and response bodies, including server-rendered HTML where indicated.

| Action | Reads | Writes | Input bytes | Output bytes |
|---|---:|---:|---:|---:|
| Publish | 3 | 7 | 202 | 82 |
| Explore one listing | 2 | 1 | 0 | 510 |
| Local filtering or search in fresh window | 0 | 0 | 0 | 0 |
| Open detail HTML, client metadata and contents | 6 | 3 | 0 | 1596 |
| Expand tracks cold | 3 | 1 | 0 | 74 |
| Related source check and candidates | 4 | 2 | 0 | 995 |
| Update | 5 | 7 | 201 | 82 |
| Unlist | 5 | 7 | 204 | 82 |
| Revoke | 5 | 7 | 2 | 83 |
| Accepted report | 3 | 3 | 21 | 26 |
| First page of 14 minimal fixtures | 14 | 1 | 0 | 1399 |

A full page includes 13 query documents and a throttle read/write. Measured payloads vary with metadata. Each additional part adds a write on publication and a delete on revocation. Default logical share storage budget is 50 MiB and the default track cap is 2500. Read, creation, management and report limits are 240, 10, 45 and 5 per keyed IP per minute respectively.

These figures exclude static assets, provider calls, headers, transport encryption, compression, Firestore wire bytes, index billing and minimum query charges. They measure application payloads and logical operations, not invoiced traffic. Local filtering invokes no handler unless a window refresh is due.
