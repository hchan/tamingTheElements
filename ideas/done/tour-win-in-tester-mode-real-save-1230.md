---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# A World Tour win in tester mode was counted in the real save

## Goal

With tester mode on and "Keep cheat progress" off, the real save is never written (docs/TESTER-MODE.md).

## Outcome

`recordTourClear` and the victory card's title used the real store whatever the tester mode was. They now use the
throwaway slot, and nothing is noted as owed, so the win cannot reach the real save later. Test:
`src/game/app/tour-clears.dom.test.ts` (the tester case read 3 clears in the real save, not 2, on the old code).

Not changed: the Survival best, Daily Challenge best, Ladder rung and Bonus Stage medals are browser records of their
own, outside the save, and are still kept in tester mode.
