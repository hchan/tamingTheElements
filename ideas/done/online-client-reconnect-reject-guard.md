---
status: done
priority: low
added: 2026-12-08
---

# OnlineClient: guard the fire-and-forget reconnect()

`onClose` calls `void this.reconnect()` with no catch. If anything inside throws (for example an `onEvent` handler), `reconnecting` stays true
forever, the rejection is unhandled and the client never reconnects or reports closed. Catch it, clear the flag and end with the network failure.
