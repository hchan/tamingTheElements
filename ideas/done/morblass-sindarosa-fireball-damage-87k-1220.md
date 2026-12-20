---
status: done
class: bug
added: 2026-12-19
priority: medium
sim: yes
---

# Morblass vs sindarosa logs 87,561 fireball damage per match

Found by the magic-retune planner: in the magic-off runs on SIM 169 and SIM 170, the morblass vs sindarosa pair logs 87,561 fireball damage per match, while every other pair is under 500. It repeats exactly and happens under production rules. Probably a damage-event double count or a stuck projectile; find it with a one-seed replay, add a failing-first test, and decide whether it changes goldens (state the reason if so).

## Outcome

Cause (measured, 2026-12-20, SIM 170): not a double count and not accounting. The pair is 2v2 Arcade with the partner offset (morblass+curomo vs sindarosa+fiara), so the fireball is fiara's. One match (256-seed run at seed 5000, match index 180, matchSeed 3371700832) books a single hit of 22,374,642 damage at tick 4720: a Fireball that lived 1800 ticks. Fireball damage grows 2% a tick with no cap (replicated legacy typo, `fireball-damage-cap-typo` in docs/legacy/KNOWN-BUGS.md, unchanged), and the Homing gem (`gemHoming`, `src/core/sim/systems/arcade/gem-effects.ts`) left the shot almost stationary: a vertical shot got a cross speed of 0.5 on its first step, was then read as horizontal and its main axis was eased toward the foe's slope down to under 1 px/tick, so it hovered on screen. The 87,561 figure was the same one-match outlier (it depends on the seed count).

Fix (category a, real sim bug): the main axis is the faster axis (`|vx| >= |vy|` steers vy, `|vy| > |vx|` steers vx). SIM_VERSION 170 -> 171 (docs/design/archon-magic.md updated). Failing-first test: `src/core/sim/systems/arcade/gem-effects.test.ts` "Homing never slows the main axis of a vertical shot (no crawling Fireball)" (fails on main: vy -7.5 instead of -8). After the fix the same 256-seed scan has no match over 2,000 fireball damage.

Golden impact: all 16 replay goldens re-recorded with `golden:record` and `golden:record --ruleset arcade`; reason: SIM_VERSION header only (verified header-only, every state hash and event unchanged). `tests/repo/fun-metrics.test.ts` pins for a fiara vs morblass Arcade match changed (supers 7 -> 9, super damage 980.87 -> 1350.8: that match plays a Homing gem). `balance:compare` shows no change, so no `balance:record`.
