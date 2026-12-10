---
status: done
added: 2026-12-10
---

# Board fight result

`src/game/app/board-fight.ts`: `finishFight(run, move, attackerWins, storage?)` plays the move with `playMove`, saves with `saveBoardRun` and returns a `BoardLineEvent` (`win` when the run ended, else `contest` or `step`). Uses only board-run.ts and board-lines.ts (plus core); no controller, no Phaser. Test: `src/game/app/board-fight.test.ts` (won contest removes the defender and adds 1 to `fights`, lost one keeps it, saved under `BOARD_KEY`, game-ending fight returns `win`). With the save call removed the save test fails with `AssertionError: expected null not to be null`.
