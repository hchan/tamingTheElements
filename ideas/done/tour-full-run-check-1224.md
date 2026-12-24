---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
class: bug
---

# tour-full-run-check-1224

Goal: prove World Tour works over a whole run, not one stage at a time: hero select to the ending, defeat and game over, reload mid-run, the Challenges entry points after a half-finished tour, and no growth from stage to stage. Fix what is broken.

## Outcome (2026-12-24)

Six bugs found and fixed:

- The Earth Bonus Stage could not reach Gold: src/game/app/bonus-stage-model.test.ts.
- Challenges then Back on the team screen reset the picked team: src/game/app/tour-full-run.dom.test.ts.
- The fight stage chip covered action bar names, the first map label lost its stage number, "Sindarosa" broke mid-word in the stage card, and the dead Continue button on the last defeat card looked live: src/ui/screens/tour-run-layout.dom.test.ts.

The whole run, defeat to game over, leaving mid-fight and the Challenges entry points are covered by src/game/app/tour-full-run.dom.test.ts.
A browser run of all nine stages showed no growth from stage to stage.
