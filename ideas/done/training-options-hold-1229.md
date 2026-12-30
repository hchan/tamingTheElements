---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Training options in the pause menu keep the fight held
## Problem
Pause in Training, open "Training options" and pick a drill (or Reset position): the drills "Standing 5-hit" and the one after it,
the ghost choice and Reset started a new match at once, which threw the pause menu away and left the fight running. A pad player
could not cycle past "Standing 5-hit" without being dropped into the fight.
## Outcome
The new match now waits until the pause menu closes (Resume); Restart still starts it at once, and a choice cycled back to what
the running match has starts nothing. Test (failed before the fix): `src/game/app/training-options-hold.dom.test.ts`.
No browser or real gamepad run.
