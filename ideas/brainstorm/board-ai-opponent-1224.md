---
status: idea
priority: medium
added: 2026-12-24
sim: no
size: S
---

# board-ai-opponent-1224

Goal: Give the Board an opponent. chooseBoardMove (src/core/board/board-ai.ts) is used only by tools/sim/board-paper.ts, so today one player moves both sides. On side 1's turn the scene waits a short beat, plays the AI move through the same step, contest and announcer path, and ignores player input. Seed the rng from the run seed and turn. No src/core change. The boardDemo e2e moves side 1 by hand: add an injectable two-human option or adapt that spec.

Files: src/game/scenes/Board.ts, src/game/app/board-ai-turn.ts, src/game/app/board-ai-turn.test.ts, src/game/scenes/board-scene.dom.test.ts, tests/e2e/board-move-to-fight.spec.ts

Test: src/game/app/board-ai-turn.test.ts (legal, deterministic move for side 1, none for side 0 or an ended run) and a scene dom test where side 1 moves with no key pressed; both fail on main.

Acceptance: A run can be played to its end against the AI; the menu flag stays off; board-move-to-fight is green on the PC.
