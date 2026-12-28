---
status: done
added: 2026-12-28
priority: low
size: small
sim: no
---

# Hard plays better Board moves than Normal

## Findings

On Hard the computer's Board moves were the Normal ones; only the fights were harder. The old `'hard'` choice in `chooseBoardMove` was weaker than `'normal'` (963 wins to 1037 losses over 2000 paper games, sides alternated) because it refused any square an enemy could answer, so `src/game/app/board-ai-turn.ts` did not pass it.

The Board move choice is in no replay, saved game or state hash: a saved Board keeps the seed, the pieces, the fight count and the level, and the computer's moves are worked out again. No `SIM_VERSION`, golden or baseline changes.

## Files

- `src/core/board/board-ai.ts`: Hard looks one reply ahead and scores living pieces, health, the Nexus hold and own element squares. Easy and Normal are unchanged, move for move.
- `src/game/app/board-ai-turn.ts`: passes the chosen level through, Hard included.
- `src/core/board/board-ai-hard.test.ts`, `src/core/board/board-ai-more.test.ts`, `src/game/app/board-ai-turn.test.ts`.

## Outcome

On Hard the computer out-plays Normal on the Board. Measured 2026-12-28 on the pure board model, 2000 games a row, sides alternated, no draws:

| Pairing | Fights by health | Fights by a weighted coin |
| --- | --- | --- |
| Normal against Easy | 1235 to 765 | 1195 to 805 |
| Hard against Normal | 1706 to 294 | 1692 to 308 |
| Hard against Easy | 1741 to 259 | 1692 to 308 |

Hard against Normal lasts 4.7 rounds on average (12 at most); Hard against Hard lasts 5.9 (16 at most), so games end. One Hard choice took 2.1 ms in the middle case and 17.9 ms at worst over 22549 positions on the Mac. Not measured against a human.

`src/core/board/board-ai-hard.test.ts` failed before the change (50 wins of 100 against Normal) and also pins every Easy and Normal choice. `src/game/app/board-ai-turn.test.ts` pins that Hard reaches the Board screen's turn.
