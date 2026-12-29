---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# The trap life pip and the Online resting words count down with the real wait.

A sweep of the numbers and meters a player sees or hears against the sim's own rule at the boundary ticks.

## Files
- `src/game/fx/trap-life-pips.ts`
- `src/game/fx/trap-life-pips-sim.test.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/rest-countdown-1228.dom.test.ts`

## Outcome
Fixed two, each with a test seen failing on the old code:
- The trap life pip stayed full for the first 1.6 to 2.8 s of the Fiara, Cyclonius, Rokcore and Treenoc traps
  (`src/game/fx/trap-life-pips-sim.test.ts`, every hero stepped through a real fight).
- The Online resting screen kept saying "about 50 min" for as long as it stayed open
  (`src/game/app/rest-countdown-1228.dom.test.ts`).

Checked and consistent: round timer, stun and tag tenths, status chips, Super meter, weather time and charge, Run, Dash, Guard,
Cleanse, assist and bench-heal readiness, trap cooldown and refusal line, Bonus Stage clock, replay and Daily times, Online
search time.

Not changed: the diminishing-returns chip (`src/game/hud/cc-dr-tracker.ts`) counts every tick while the sim's ward counts game
ticks; crowd control is a dev and test flag only, so no player sees it.
