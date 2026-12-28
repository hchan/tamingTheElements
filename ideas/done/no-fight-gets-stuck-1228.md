---
status: done
added: 2026-12-28
priority: medium
size: small
sim: yes
class: bug
---
# A knocked-out hero now stays out, and can neither hurt the round winner nor get health back

## Goal

Drive real sim matches with random but legal inputs, all released heroes, team sizes 1, 2 and 3, and prove any state a
player would call broken: a hero who can never act again, a state that never ends, a match with no result, values out of
range, objects that pile up, a knocked-out hero that still acts.

## Files

- `src/core/sim/systems/arcade/wound.ts`
- `src/core/sim/systems/melee.ts`
- `src/core/sim/systems/arcade/hit.ts`
- `src/core/sim/step.ts`
- `src/core/sim/fight-never-stuck.test.ts`
- `src/core/version.ts`
- `docs/ARCHITECTURE.md`
- `docs/DETERMINISM.md`
- `docs/design/archon-magic.md`
- `tests/fixtures/replays/`

## Acceptance

- Matches and ticks run are stated; each fault has a replayable case and a cause as file:line.
- Any new test can be shown to fail.

## Outcome

Run: 361 fuzzed matches, 1,840,687 ticks, team sizes 1 to 3, both sides (some seeds also forced meter, magic and low
health). No throw, every match reached a result (longest 16,653 ticks), no hero stuck (longest wait 198 game ticks, during
a Super), timers, ability counts and live objects stayed bounded. A knockout of both sides on the same tick never came up
in the fuzz; set up by hand it ends as a draw.

Fixed in SIM_VERSION 188 (all 17 goldens change only in the `simVersion` header). `src/core/sim/fight-never-stuck.test.ts`
plays 26 whole matches to a result and has one test per rule; each failed on the old sim:

- a wound pulses only during the fight, so it cannot kill the round winner;
- a wound takes no more than the health left, and runs before the death pass, so a benched hero it finishes is knocked out
  even when its rest heal is due (with the clamp alone the rest heal brought it back);
- a knocked-out caster's Steal Health swing heals no one;
- Molten Hide takes nothing from a knocked-out attacker (its health went negative and lowered the time-over score).

Replay of the wound fault on the old sim (SIM_VERSION 187). Legal-input replay: flags `{ ...DEFAULT_SIM_FLAGS, rulesetArcade: true }`, simVersion 1, seed 46, chapter 1, difficulty 1,
p1 `[vortigal, xp 0, lifePm 41]`, p2 `[kindrel, xp 0, lifePm 160]`. p1 is knocked out at loop tick 552, kindrel dies at
tick 650. Inputs as tick=Cmd value, all other ticks 0:
p1 71-72=10, 73=8, 75-106=8, 107=40, 127=9, 129=9, 176-198=2, 224-239=8, 240=40, 293=4, 297=4, 336-339=8, 346=8, 353=41,
355=9, 448=40, 449-451=8, 452=40, 453-454=8, 468=9, 469-480=8, 481=9, 483=1, 501-512=2, 513=34, 535=6, 545=2;
p2 72=5, 73-74=4, 76-87=4, 88-89=20, 90=4, 97-107=4, 128-131=6, 135-138=4, 141=2, 143=2, 161-172=1, 173=17, 174=1,
182-198=1, 206=8, 208=8, 226-239=4, 271=16, 293=8, 297=8, 321-323=4, 332=4, 350-359=6, 382=16, 406=8, 410=8, 437-448=4,
450-452=4, 475-480=4, 481=6, 483=2, 501-509=1, 510=17, 520=1, 523=1, 544=17.

Replay of the corpse heal on the old sim. Legal-input replay: the test's `player()` with actions `[primary, secondary, secondary, dash, guard]`, seed 55, live flags
as above, p1 `[wispera lifePm 80, kindrel]`, p2 `[brazgor, kindrel]`. At loop tick 580 the knocked-out wispera goes from 0
to 8.15 health and team 0 scores 1013 instead of 1000.

### Not proven

- A time-over verdict flipped by the corpse's health (only the score change was shown).
- Arcade balance baselines were not re-measured after the fix (they do not pin `SIM_VERSION`).
- A Steal Health swing still heals a caster whose health is already 0 earlier in the same tick (a trade, not yet knocked
  out); left as it is.
- A tag-in that puts a taller hero 10 to 18 px below the arena for one tick (seen once, seed with brazgor replacing
  ouroth); not reproduced in a second sweep, and not measured under hit-stop.
- Nothing was checked in a browser, online (rollback) or against the CPU player.
