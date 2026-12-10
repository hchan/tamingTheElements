---
status: done
added: 2026-12-08
sim: no
size: S
---

# Lobby link testkit

`online-lobby.dom.test.ts` and `online-quick-lobby.dom.test.ts` each hand-built the relay-to-LobbyLink wiring (`listener`, `seen`, `flush`) and the welcome frame literal. Move both into `src/game/app/lobby-link-testkit.ts` (`relayLink`, `welcomeFrame`) and use it in both tests. `lobby-private.test.ts` is left alone.
