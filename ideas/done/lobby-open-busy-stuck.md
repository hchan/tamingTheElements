---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Lobby: busy on ROOM_OPEN leaves `opening` stuck

`onError` ERR_BUSY (src/game/net/ws/lobby-state.ts) only cleared `joining`. A busy answer to ROOM_OPEN or a private ROOM_CREATE left `opening`/`openingPrivate` true, so Host, Create private and Join refused until reload, and Leave then added a stale create.

Fix: with nothing joining, ERR_BUSY clears `opening` and `openingPrivate` and sets issue 'already-open'; a pending stale open (staleCreates > 0) is used up instead.
