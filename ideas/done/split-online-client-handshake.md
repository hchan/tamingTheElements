---
status: done
added: 2026-11-30
sim: no
size: S
---

# Split the handshake/connect section out of online-client.ts

`src/game/net/ws/online-client.ts` is 484 lines. Move the connect plumbing (protocol constants, HELLO encoding, `SocketHub`, and the session/ticket HTTP calls with their resting bookkeeping) into a sibling `online-handshake.ts`, as `tour.ts` -> `tour-cards.ts` and `online-quick.ts` -> `online-quick-live.ts` were split. Behaviour unchanged; public exports of `online-client.ts` unchanged. Needs no sim slot; docs/REPO-MAP.md is not touched by this slice.
