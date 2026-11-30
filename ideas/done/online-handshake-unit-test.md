---
status: done
added: 2026-11-30
sim: no
size: S
---

# Direct unit tests for online-handshake

`src/game/net/ws/online-handshake.ts` (hello payload, ok/fail, SocketHub, RelayHttp post/session/ticket/rest and the resting window) is only covered indirectly through the online-client tests. Add `online-handshake.test.ts` with a fake fetch and fake clock, no network.
