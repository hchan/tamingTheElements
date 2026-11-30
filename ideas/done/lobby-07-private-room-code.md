---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Private room code in the lobby

Goal: keep the room-code path as the private game route inside the lobby screen (one client path in relay.ts). Depends on lobby-04.

What shipped: `src/game/net/ws/lobby-private.ts` (`privateStep` create/join wrapper over `lobbyStep`, `formatRoomCode`) plus tests; one state, no UI. The fake relay does not model ROOM_CREATE/ROOM_JOIN yet.
