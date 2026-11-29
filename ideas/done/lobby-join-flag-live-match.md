---
status: done
added: 2026-11-29
priority: normal
sim: no
size: S
parent: online-lobby
---

# --lobby-join flag in tools/live-match.ts

Goal: `pnpm online:live-match --lobby-join` calls `runLobbyJoinSmoke` (tools/live-lobby-smoke.ts) over two real connections. Address from env TTE_RELAY_URL only (never printed), one run of 2 frames (far under the 150 frames/s grant), one live runner at a time. Offline only: unit tests use FakeLobbyRelay; no live run (owner-only, once lobby-08 turns the lobby flag ON).

Done: 08ba8c428
