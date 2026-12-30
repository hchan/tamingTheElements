---
status: done
priority: low
added: 2026-12-30
sim: no
class: bug
size: S
---

# life-ghost-past-bar-end-1230

Goal: a light chip off a nearly full life bar drew its gold ghost up to 3 px past the full end of the bar (outside the
frame): the 3 px minimum width was added beyond the fill. Both sides, main bars and bench chips.

## Outcome

- The ghost stops at the bar's end and keeps its 3 px by reaching back over the fill. Test:
  `src/game/hud/hud-bar-painter.bounds.test.ts`.
