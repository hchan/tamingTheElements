---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Online screen test with the open games list mounted

Goal: a DOM test in online-quick-screen.dom.test.ts (or a new file) that passes a `lobby` dep to `quickMatchScreen`, checks the list sits above Back, Tab still wraps, Find an opponent is unaffected, and leaving the screen closes my hosted game. lobby-04 only tested the list on its own.

Shipped: 2026-11-28, src/game/app/online-quick-lobby.dom.test.ts (4 tests; fails with the list after Back or without lobby.stop on unmount); online-quick-kit rig() takes an optional lobby dep.
