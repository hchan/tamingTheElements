---
status: done
added: 2026-12-10
sim: no
priority: low
---

# Board layer Phaser scene

Goal: No Phaser scene mounts the board frame yet; add a thin scene that mounts it. Parent: archon-board-layer.

Files: src/game/board-frame.ts, src/game/board-controller.ts, one new scene file.

Test: A dom or unit test that the scene creates and destroys the board frame cleanly.

Acceptance: The scene mounts the board frame and tears down without leaks.

Progress: 2026-12-10 board-scene-dark added src/game/scenes/Board.ts (unregistered, no menu entry) with a dom test; registering it and a menu entry remain.
Progress: 2026-12-10 board-scene-register added Board to the scene list in phaser-config.ts (not autostarted); menu entry remains.
Progress: 2026-12-10 board-scene-demo-flag added dev/test-only `?ff=boardDemo` (createGame starts Board with `newBoardRun(seed ?? 1)` after Preload). Still NO menu entry (owner-gated); this is only a step toward it.
Progress: 2026-12-10 board-demo-shot added tests/e2e/board-demo-shot.spec.ts (P2, long gate: visual) opening `?ff=boardDemo&seed=1`, pressing ArrowRight and R, screenshotting the canvas; the board renders.

2026-12-11 (coordinator): done. The scene already exists on main (src/game/scenes/Board.ts, dev route ?ff=boardDemo, e2e board-demo-shot passed on the PC); see [board-scene-slice-d-verified](board-scene-slice-d-verified.md).
