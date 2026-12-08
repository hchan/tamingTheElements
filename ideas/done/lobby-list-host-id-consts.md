---
status: done
sim: no
size: S
added: 2026-12-08
---

# Lobby list and host id constants

`online-lobby-view.ts` hard-codes the `lobbyList` and `lobbyHost` DOM ids, and two dom tests repeat them. Export `LOBBY_LIST_ID` and `LOBBY_HOST_ID` and use them in the three files. Id values unchanged.
