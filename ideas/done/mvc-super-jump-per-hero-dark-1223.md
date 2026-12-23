---
status: done
added: 2026-12-23
priority: medium
size: S
sim: dark
class: feature
parent: mvc-dash-roll-cancel
---
# Per-hero super jump cooldown override (dark)

Parent: [mvc-dash-roll-cancel](../brainstorm/mvc-dash-roll-cancel.md) (the SUPER_JUMP_ENABLED row of docs/design/dark-flags.md).

Goal: a per-character super jump cooldown override (integer ticks, LUT keyed by character id, default the global SUPER_JUMP_COOLDOWN_TICKS), read where the cooldown is applied (`src/core/sim/systems/arcade/dash.ts`). Only rokcore gets an entry: the global sweep (300/360/420/500, Hard AI, 16 seeds) was NO-GO and rokcore is the only hero that recurs (-7.9 to -11.2 pp). SUPER_JUMP_ENABLED stays off: no SIM_VERSION bump, goldens and baselines untouched.

Measure (flag on locally, not committed): `pnpm balance:compare --ruleset arcade --roster full --ai-level hard` for rokcore 240 and 200 at global 300. GO only if no hero moves 5 pp or more.

## Outcome

Code (dark, flag off, byte-identical): `src/core/data/arcade-super-jump.ts` (`SUPER_JUMP_COOLDOWN_OVERRIDE_TICKS`, only `rokcore: 240`, and `superJumpCooldownTicks(defId)`), read in `src/core/sim/systems/arcade/dash.ts` and the dash cooldown property check. Test: `tests/repo/super-jump-per-hero-dark.test.ts` (override for rokcore, global default for every other hero, applied by the dash with the flag forced on; the dash case fails with the lookup reverted to 300).

Measurements (not committed: `SUPER_JUMP_ENABLED` and `ARCADE_AI_SUPER_JUMP_ON` flipped locally), `pnpm balance:compare --ruleset arcade --roster full --ai-level hard`, 16 seeds, against arcade-hard-baseline, global cooldown 300, one run per set (estimates):

| rokcore cooldown | beyond 5 pp | max move | worst heroes | GO/NO-GO |
|---|---|---|---|---|
| 240 | 6 of 24 | 10.1 (rokcore -10.1) | rokcore -10.1, zephra -7.3, ishimi +6.2, abyssor +6.0, lavax -5.4 | NO-GO |
| 200 | 5 of 24 | 9.3 (rokcore -9.3) | rokcore -9.3, zephra -7.3, abyssor +6.0, lavax -5.2, morblass -5.1 | NO-GO |

Finding: a shorter rokcore cooldown barely moves rokcore (-10.4 at 300, -10.1 at 240, -9.3 at 200), and zephra, abyssor and lavax stay past 5 pp regardless, so the cooldown is the wrong lever for rokcore and a per-hero cooldown will not reach GO. Do not flip. Next lever to try: rokcore's super jump reach or recovery, or the AI trigger, rather than cooldown.
