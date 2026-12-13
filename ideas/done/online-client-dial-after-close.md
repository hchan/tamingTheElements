---
status: done
added: 2026-12-13
priority: medium
---

# Online client: dial() after close()

`OnlineClient.dial()` never checked `over()` between the `/ticket` fetch and the handshake, nor before its second attempt. A `close()` during the
ticket wait still opened a WebSocket and sent HELLO; on a reconnect that HELLO carried the old session id, so the relay resumed a session the
player had left. Fixed: `dial` returns `fail(NET)` without building a socket once `over()` is true (checked before each attempt and after each
ticket await). Tests in `src/testing/net/online-client-connect.test.ts` (deferred ticket on first connect and on reconnect).
