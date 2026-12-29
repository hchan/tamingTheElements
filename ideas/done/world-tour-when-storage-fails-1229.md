---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
---

# What a World Tour or Versus player loses when browser storage fails

## Goal

Trace every write World Tour and Versus make through storage that is blocked, full or fails partway, and through reads that
throw. The game must keep running, claim nothing as saved that was not, keep an earlier good record, and say so once in plain
words. Fix only faults a player would meet.

## Files

- src/game/app/tour-storage-fails-1229.dom.test.ts
- ideas/done/world-tour-when-storage-fails-1229.md

## Outcome

No fault found that a player would meet, so no source file changed. The run, the clear count, medals, the Daily best, Survival
best, Ladder rung, the Board game and replays each say when they could not be saved.

One gap in the tests: with the page's held copy of a refused run or Board game switched off, the tour, Board, Ladder,
challenges, damaged-save and Survival tests all still passed. `src/game/app/tour-storage-fails-1229.dom.test.ts` now covers it,
with reads that throw and a Survival streak refused over an earlier best.

Left as they are:

- With storage blocked, the team picker still reads "Your run is saved in this browser." The next card says it is not saved.
- A Ladder, Daily or Survival result left at the knockout, or a Survival run left between rounds, is not reported when refused.
- If both the run and the clear count fail to save, the victory card's second note replaces the first.
- A `getItem` that throws while `setItem` works would let a new result overwrite an earlier one. No browser setting known to
  us behaves that way.

Unproven: no browser run, no real full or blocked browser storage.
