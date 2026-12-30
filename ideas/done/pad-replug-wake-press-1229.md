---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# pad-replug-wake-press-1229

The button that woke a plugged-back gamepad acted: on the World Tour Board Start left for the menu, and on the two-player
hero picker A picked, B removed a hero and Start began the fight.

## Outcome

A returning pad's first reading now presses nothing on either screen. A pad never seen before is unchanged.
Tests: `src/game/app/board-pad-poll.test.ts` and `src/ui/screens/pick-input.dom.test.ts` (4 cases failed before the fix).
Also probed, no fault: an unplugged pad holds no direction or button in a fight's input.
Not checked: a real browser or real gamepad.
