---
status: idea
added: 2026-11-18
sim: no (protocol frame, src/core/net, fake service) | size: medium | blocked-by: backend service support for rematch pairing
---

# Online quick match: rematch with the same opponent

Play again currently re-queues, so the next opponent is random. A rematch offer (both press Again, the service pairs the same two) would keep a good game going. Needs a protocol frame for "rematch with my last opponent" (see ONLINE-PROTOCOL.md; the fake service already has `startMatch` for a rematch pair) and a short timeout back to the queue.
