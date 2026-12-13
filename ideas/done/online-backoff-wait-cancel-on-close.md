---
status: done
added: 2026-12-13
priority: medium
---

OnlineClient.close() during a reconnect backoff wait now cancels the pending timer and wakes the loop.
