---
status: done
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

## Outcome

Done 2026-12-24. The computer plays side 1: after a 600 ms beat the Board scene puts `chooseBoardMove` through the same controller, contest and announcer path as a player's move, and drops the player's keys and pad meanwhile. The rng is seeded from the run seed and the turn. The beat counts update time, so a closed scene plays nothing. A computer contest that fails waits for a confirm instead of retrying by itself. The Board menu flag stays off.

- One `src/core` line after all: the barrel exports `chooseBoardMove`, because depcruise `core-only-via-index` forbids the deep import. No rule or sim change.
- The `?ff=boardDemo` e2e was adapted (no two-human option).
- Tests: `src/game/app/board-ai-turn.test.ts`, `src/game/scenes/board-scene.dom.test.ts` (includes a whole run played to its end), `tests/e2e/board-move-to-fight.spec.ts`.
- Screenshot: `.scratch/board-ai-opponent-1224/shots/board-ai-reply.png` (builder worktree scratch).
