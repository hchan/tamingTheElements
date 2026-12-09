---
status: done
priority: low
added: 2026-12-08
---

# OnlineClient: close() during connect()

Fixed: connect() now checks `over()` after dial(), closes a late-WELCOME socket and returns a failure (mirrors reconnect()). Tests in src/testing/net/online-client-connect.test.ts.
