---
status: done
sim: no
size: S
added: 2026-12-08
---

# Lobby host/list test id consts

Three dom tests in src/game/app (online-quick-lobby, online-lobby-demo, online-quick-live-lobby) still use the string literals 'lobbyHost' and 'lobbyList'. Import LOBBY_HOST_ID and LOBBY_LIST_ID from ./online-lobby-view instead. Test-only.
