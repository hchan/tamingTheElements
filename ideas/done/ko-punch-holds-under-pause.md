---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The KO camera punch-in holds under the pause menu

## Goal

Pausing just after a knockout left the 700 ms camera punch-in running behind the menu, so it was over by Resume. The KO
wash, banner and hit effects all hold.

## Files

- `src/game/fx/arena-pan.ts`
- `src/game/fx/arena-pan-pause.dom.test.ts`

## Outcome

Fixed; `src/game/fx/arena-pan-pause.dom.test.ts` failed before. The punch holds while the pause menu is up and finishes
after Resume. A sim held with no menu (the match-ending knockout, manual stepping) still plays it.

Not proven: no browser run or screenshot.
