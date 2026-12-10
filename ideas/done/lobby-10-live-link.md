---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
blocked-by: lobby-08-backend-request
parent: online-lobby
---

# Lobby panel: live link on the real relay

lobby-04 mounts the lobby panel in the Online screen through `QuickDeps.lobby` (a `LobbyLink`), but only the dev `?lobbyDemo=1` preview (fake relay) supplies one. Wire `OnlineClient` to expose raw lobby frames (0x21 to 0x27 and ROOM_CREATED) as a `LobbyLink`, hand the panel's `onMatch` into the existing hero pick, and add the lobby chat dock (`mountLobbyChatDock`). Also confirm the element byte order (fire, water, air, earth) and the ping hint unit (tens of ms) with the backend; both are estimates in `online-lobby-model.ts`.

Closed 2026-12-10: evidence src/game/app/online-lobby-link.ts, src/game/app/online-quick-mount.ts (mountLobbyChatDock) and [lobby-10-live-lobby-link](lobby-10-live-lobby-link.md).
