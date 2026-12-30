---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# A hazard warning countdown could start partly full

The view kept the longest warning it had seen. A rockfall warning (2 s) cut off by a round end or a cast Weather left the
next 1 s warning starting half gone. A view first drawn mid-warning started empty.

## Outcome

The view now takes the total from the warning time of the hazard kind (`hazardWarnTicks`). Drawing only, `src/core`
untouched. Test: `src/game/fx/hazard-countdown.test.ts` (failed before the fix).
