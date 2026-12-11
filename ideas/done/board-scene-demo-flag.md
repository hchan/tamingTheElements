---
status: done
added: 2026-12-10
sim: no
priority: low
---

# Board scene demo flag

Goal: `?ff=boardDemo` (dev and test builds only, same pattern as `cinematicDemo`) starts the Board scene after Preload with `newBoardRun(seed ?? 1)`. No menu entry (owner-gated). Parent: board-layer-phaser-scene (stays open for the menu entry).

Files: src/game/platform/flags.ts, src/game/app/main.ts, src/game/boot/phaser-config.ts, flags.test.ts, main.dom.test.ts.

Test: flags.test.ts (parses in dev/test, off in production); main.dom.test.ts (boot with boardDemo calls createGame with the run).

Acceptance: Production flags unchanged; no sim, golden or asset change.
