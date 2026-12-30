---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---
# Pause rebound to the d-pad or a bumper resumed the fight while moving through the pause menu

The pause menu moves by d-pad, LB and RB, and only A and B were kept from also resuming. The Bonus Stage pause did the same,
and in an online match such a press closed the Leave prompt.

## Outcome

`isPadMenuButton` (`game/platform/input/pad-bindings.ts`) keeps all of them for the open menu; the hints then name only B.
Test: `src/game/app/pause-pad-menu-button.dom.test.ts`. Not tried with a real gamepad or browser.
