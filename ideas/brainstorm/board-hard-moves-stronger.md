---
status: idea
added: 2026-12-28
priority: low
size: small
sim: no
---

# Hard plays better Board moves than Normal

On Hard the computer's Board moves are the Normal ones; only the fights are harder. `chooseBoardMove(..., 'hard')` in `src/core/board/board-ai.ts` is not stronger than `'normal'`, so `src/game/app/board-ai-turn.ts` does not pass it.

Measured 2026-12-28 on the pure board model (2000 games a row, sides alternated, fights by health; a weighted coin gives the same picture): Normal beats Easy 1235, Hard beats Easy only 1117, Hard against Normal 963 to 1037. Hard refuses any square an enemy could answer, which makes it passive. Not measured against a human.
