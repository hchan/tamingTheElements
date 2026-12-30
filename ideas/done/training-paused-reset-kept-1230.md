---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# "Reset position" chosen in the pause menu is not forgotten
## Problem
In Training, open "Training options" from the pause menu, press "Reset position", then cycle "Next drill" past "Standing 5-hit".
On Resume the fight had not been reset: going back to the running match's drill setting called off every waiting new match.
## Outcome
A waiting Reset now stays waiting until Resume. Test (failed before the fix): `src/game/app/training-options-hold.dom.test.ts`.
No browser or real gamepad run.
