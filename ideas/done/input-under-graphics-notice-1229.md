---
status: done
added: 2026-12-29
sim: no
size: S
blocked-by: none
priority: medium
class: bug
---

# input-under-graphics-notice-1229

See whether a fight or the World Tour board still reads the gamepad or keyboard under "The graphics stopped."

## Outcome

Real for an online match, which goes on stepping under the notice: the pad, and keys held as the picture went, still
drove the hidden fighter, and the pause button opened the Leave prompt unseen. In a local fight, Start on a second pad
opened the hero picker unseen. All three now stand down while the screen is covered (`platform/input/screen-cover.ts`);
a button still held when the picture returns is not a new press.
Not real: the World Tour board and local fights do not run their frames under the notice, and a key pressed under it
never reached the fight.
Test: `src/game/app/graphics-notice-fight.dom.test.ts` (5 of its 7 cases failed before the fix).
