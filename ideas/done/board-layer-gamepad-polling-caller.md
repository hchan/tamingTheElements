---
status: done
added: 2026-12-10
sim: no
priority: low
---

# Board layer gamepad polling caller

Goal: Nothing calls the gamepad polling for board-frame; wire a caller so Backspace and pad button 8 concede work. Related: board-layer-phaser-scene.

Files: src/game/board-frame.ts, src/game/board-controller.ts (and the scene once it exists).

Test: Unit test feeding a fake pad with button 8 pressed and a Backspace key, expecting concede.

Acceptance: Backspace and pad button 8 trigger concede in the board frame.

## Progress

- 2026-12-10: pure adapter `padFrameInput` in src/game/app/board-pad-poll.ts (board-pad-poll-adapter); the scene still has to call it each frame.
- 2026-12-10: done (board-scene-pad-concede-test): Board.update already polls the pad; src/game/scenes/board-scene-pad.dom.test.ts pins pad button 8 and Backspace conceding.
