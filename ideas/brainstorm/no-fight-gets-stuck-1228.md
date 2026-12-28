---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: yes
class: bug
---
# No fight gets stuck, but a knocked-out hero can still hurt the round winner and get health back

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

The test src/core/sim/fight-never-stuck.test.ts plays 26 whole matches to a result (about 9 s) and pins both faults below
with `it.fails`. With hit stun made 1000 times longer in a copy of the sim the sweep reports "cannot act"; with each fix
below applied to a copy, its `it.fails` case turns red.

### OPEN 1: a wound keeps ticking after the knockout and kills the round winner

Cause: src/core/sim/systems/arcade/wound.ts `woundSystem` has no fight gate (over-time has one) and does not clamp, so
health also goes negative (seen -2.09) until the next death pass. The round result does not change.
Fix (needs a SIM_VERSION bump): start the system with `if (!inFight(s)) return;` and take
`Math.min(s.status[b + StatusField.mag] ?? 0, s.hp[id] ?? 0)`.

Legal-input replay: flags `{ ...DEFAULT_SIM_FLAGS, rulesetArcade: true }`, simVersion 1, seed 46, chapter 1, difficulty 1,
p1 `[vortigal, xp 0, lifePm 41]`, p2 `[kindrel, xp 0, lifePm 160]`. p1 is knocked out at loop tick 552, kindrel dies at
tick 650. Inputs as tick=Cmd value, all other ticks 0:
p1 71-72=10, 73=8, 75-106=8, 107=40, 127=9, 129=9, 176-198=2, 224-239=8, 240=40, 293=4, 297=4, 336-339=8, 346=8, 353=41,
355=9, 448=40, 449-451=8, 452=40, 453-454=8, 468=9, 469-480=8, 481=9, 483=1, 501-512=2, 513=34, 535=6, 545=2;
p2 72=5, 73-74=4, 76-87=4, 88-89=20, 90=4, 97-107=4, 128-131=6, 135-138=4, 141=2, 143=2, 161-172=1, 173=17, 174=1,
182-198=1, 206=8, 208=8, 226-239=4, 271=16, 293=8, 297=8, 321-323=4, 332=4, 350-359=6, 382=16, 406=8, 410=8, 437-448=4,
450-452=4, 475-480=4, 481=6, 483=2, 501-509=1, 510=17, 520=1, 523=1, 544=17.

### OPEN 2: a knocked-out hero's Steal Health swing heals the corpse

The swing still out when its caster is knocked out in a team fight can land later and give the corpse health, which the
time-over score (`teamHpPm`, src/core/sim/systems/arcade/round.ts) then counts.
Cause: the STEAL_HEALTH branch of src/core/sim/systems/melee.ts (line 206) heals the caster without a dead check. Note that
`isDead` there reads only `EntityFlag.alive`, which an Arcade knockout keeps, so it cannot be used for this.
Fix (needs a SIM_VERSION bump): `if (((s.flags[caster] ?? 0) & EntityFlag.dead) === 0)` before the heal.

Legal-input replay: the test's `player()` with actions `[primary, secondary, secondary, dash, guard]`, seed 55, live flags
as above, p1 `[wispera lifePm 80, kindrel]`, p2 `[brazgor, kindrel]`. At loop tick 580 the knocked-out wispera goes from 0
to 8.15 health and team 0 scores 1013 instead of 1000.

### Not proven

- A time-over verdict flipped by the corpse's health (only the score change was shown).
- A tag-in that puts a taller hero 10 to 18 px below the arena for one tick (seen once, seed with brazgor replacing
  ouroth); not reproduced in a second sweep, and not measured under hit-stop.
- Nothing was checked in a browser, online (rollback) or against the CPU player.
