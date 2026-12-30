---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# pad-capture-wake-and-swap-1230

1. While the Help screen waited for a new gamepad button, the press that woke a gamepad (connected for the first time,
   plugged back, or a second one) was bound at once, though the screen says to press any button and then the new one.
2. In a two-player fight, both gamepads out and back the other way round (different models): pulling Player 1's pad no
   longer paused the fight.

## Outcome

What is down at a pad's first reading of a capture is now held until let go. A seat that moves now counts its old number
as vacated when another model sits on it. Tests: `src/ui/screens/pad-bindings-wake.dom.test.ts` and
`src/game/app/pads-swapped-numbers.dom.test.ts` (4 cases failed before the fix).
Left as is: two gamepads of one model that swap numbers cannot be told apart, so they swap players.
Not checked: a real browser or real gamepad.
