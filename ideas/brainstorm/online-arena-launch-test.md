---
status: brainstorm
added: 2026-11-29
---

# Test launchOnlineArena wiring

sim: no | size: small | blocked-by: none

Pin launchOnlineArena (src/game/app/online-arena.ts, 79 lines, no test). New src/game/app/online-arena.dom.test.ts: vi.mock the phaser-config createGame; node gets child #game and class onlineLive; launch.net omits inputDelay/batchEvery/tickLimit when undefined and passes them when set; ?matchticks=40 gives tickLimit 40, ?matchticks=-1 absent. Fails without the conditional spreads. No phone work.
