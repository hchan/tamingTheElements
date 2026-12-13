---
status: done
added: 2026-12-10
---

# Board scene (dark)

Added src/game/scenes/Board.ts, a thin Phaser scene (not registered in the boot config): create(run) builds the frame model, update runs frameStep with keys and the pad poll and draws the items into one Graphics, shutdown destroys it and removes key listeners. Test: src/game/scenes/board-scene.dom.test.ts.
