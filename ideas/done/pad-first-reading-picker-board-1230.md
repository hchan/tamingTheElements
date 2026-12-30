---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# pad-first-reading-picker-board-1230

A gamepad first listed while the two-player hero picker or the World Tour Board was up acted with the button that woke it: A
picked or confirmed, Start began the fight or left for the menu. On the Board an axis resting off centre also drifted the
cursor. Menus, fights and the other pad screens already ignore what is down at a pad's first reading.

## Outcome

Both screens now take a pad's first reading as already held. A direction on it does not steer the Board until it changes.
Tests: `src/ui/screens/pick-input.dom.test.ts` and `src/game/app/board-pad-poll.test.ts` (7 cases failed before the fix).
Also probed, no fault: unplug mid-fight, replug at another index, two-player pad ownership, short button and axis arrays.
Left as is: in a fight a direction held or resting at a pad's first reading moves the hero, on purpose.
Not checked: a real browser or real gamepad.
