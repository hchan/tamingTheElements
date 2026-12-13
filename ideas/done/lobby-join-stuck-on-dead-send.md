---
status: done
added: 2026-12-13
priority: high
Sim: no
---

# Lobby join stuck on a dead send

`lobbyStep` set `joining` before it was known the frame went out; only frames cleared it, so a dropped ROOM_JOIN blocked every later join and host. Fix: `joiningAtMs` plus `LOBBY_JOIN_TIMEOUT_MS` (15 s); `onTick` clears an unanswered join with issue `no-room`. Code: `src/game/net/ws/lobby-state.ts`, test in `lobby-state.test.ts`.
