---
status: done
priority: low
added: 2026-12-08
---

# Lobby: leave while opening, late ROOM_CREATED accepted

Cancel while the game is still opening sends ROOM_LEAVE and clears `opening`, but the relay's ROOM_CREATED for that open still arrives and
`room-created` accepts it, so the client shows a hosted room it left (or takes the stale code for a new open). Fix: `staleCreates` counter in
LobbyState; a leave during `opening` increments it; ROOM_CREATED, error 8 and the name-rejected ERROR 1 (all answers to an open) consume it first.
Files: src/game/net/ws/lobby-state.ts, lobby-state.test.ts.
