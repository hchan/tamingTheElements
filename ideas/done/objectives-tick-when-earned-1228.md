---
status: done
added: 2026-12-28
priority: medium
size: S
sim: no
class: bug
---

# A story fight counts from the knockout, a finished story earns the last title and its last objective reads as done

## Files

- `src/game/app/flow-screens.ts`
- `src/ui/screens/objectives.ts`
- `src/ui/screens/titles.ts`
- `src/game/app/flow-battle.dom.test.ts`
- `src/ui/screens/titles.test.ts`
- `src/ui/screens/titles-audit-1218aa.test.ts`

## Outcome

Three defects fixed.

- A story fight was saved only when the results screen was due, so leaving in the beat after the knockout lost the XP, the Snag
  and a completion. It is now saved at the knockout, once, as World Tour and Online fights already are.
  Test: `src/game/app/flow-battle.dom.test.ts`.
- "Elemental Master" needed chapter 6 and a game stops at chapter 5. A finished story now earns it, so "Stone Warden" is only a
  ladder rating title. Tests: `src/ui/screens/titles.test.ts`, `src/ui/screens/titles-audit-1218aa.test.ts`.
- With the Eternal Void beaten, the chapter 4 screen said "No objectives at this time." beside "Begin next chapter". It now says
  the objective is complete. Test: `src/game/app/flow-battle.dom.test.ts`.
