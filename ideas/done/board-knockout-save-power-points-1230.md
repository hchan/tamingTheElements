---
status: done
added: 2026-12-30
priority: high
size: small
sim: no
class: bug
---

# A Board contest saved at the knockout follows the power points

## Goal

The save made at a contest's knockout was played on a copy without the power points. A contest reached only with the extra move
of a fire or air point threw there ("illegal board move") and was not saved; a water or earth heal due to the next side was
left out of the save.

## Files

- `src/game/app/board-fight.ts`
- `src/game/app/board-fight.test.ts`

## Outcome

Test: `src/game/app/board-fight.test.ts` (six seeded games, all failed before the fix).

The copy gets the run's power points before the move is played. Unproven: what the Arena showed in a browser when the save threw.
