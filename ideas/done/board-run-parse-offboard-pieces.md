---
status: done
added: 2026-12-12
priority: medium
---

# Board run parser accepts off-board pieces and negative counters

`parseBoardRun` in `src/game/app/board-run.ts` checks only that numbers are integers. From `serializeBoardRun(newBoardRun(5))`, a piece row `[0,"quarrak",0,140,99,-4]` (off the board), `round: -7, fights: -1` and `hold: [-3,-3]` all parse. An off-board piece then reads `layout.cells[p.y * BOARD_SIZE + p.x]` in `board-draw.ts`, which is undefined.

## Brief
- files: `src/game/app/board-run.ts`, `src/game/app/board-run.test.ts`
- goal: require `0 <= x, y < BOARD_SIZE` (import from `'../../core'`), and non-negative `fights` and `hold`, `round` at least the lower bound `newBoardRun` uses.
- test: change one field at a time on the serialized run (x = `BOARD_SIZE`, y = -1, round -1, fights -1, hold `[-1, 0]`); each must parse to `undefined`. A corner piece at `(BOARD_SIZE-1, BOARD_SIZE-1)` still parses.
- acceptance: new cases pass, the round-trip test passes, saves the game writes keep loading.
- sim: no. size: S.
