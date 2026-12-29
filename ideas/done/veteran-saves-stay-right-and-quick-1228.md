---
status: done
added: 2026-12-28
priority: medium
class: bug
---
# A full Garrison no longer costs progress, and a veteran is told only what can still happen

Found by building a veteran save.

- Snagging had no limit in a fight, but a save with more than 100 heroes is refused when read back, so the 101st hero
  cost progress (a backup was restored, or the newest heroes were cut)
- A hero at its XP cap was told it "gained 0 XP." after every win
- The Ladder card still said "climb one rung per win" at rung 20 of 20

## Outcome

- A Snagged hero past the 100th does not join, the save stays readable and the results screen says why
- A hero with nothing left to gain reads "has no XP left to earn in this chapter."
- At the top rung the Ladder card reads "you are at the top"

Test (the Garrison cases run on both the localStorage and the IndexedDB store):

- `src/game/app/veteran-save-1228.dom.test.ts`

The limit is applied in the app. The rules (`src/core/rules/results.ts`) still add every Snagged hero, as legacy did.

## Files

- `src/game/app/garrison-cap.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/flow-ctx.ts`
- `src/game/app/flow-results.ts`
- `src/game/app/tour-challenges.ts`
- `src/game/app/veteran-save-1228.dom.test.ts`
- `ideas/done/veteran-saves-stay-right-and-quick-1228.md`
