---
status: done
added: 2026-12-23
priority: low
size: S
sim: dark
class: balance
parent: super-jump-ai-trigger-remeasure-1223
---
# Super jump arm B: 32-seed measure and a per-hero look at morblass, glimmaw, rokcore

Arm B failed the 5 pp bar on seed base 2002 at 16 seeds (morblass -5.7, glimmaw +5.5, rokcore -5.4) while passing on 1 and 1001. Re-measure with 32 seeds per base (`balance:compare --seed S`, own flags-off run per base) to separate noise from a real shift; only if a hero stays past 5 pp on most bases is a per-hero lever worth building. Until then SUPER_JUMP_ENABLED stays off.

## Outcome

Verdict: **NO-GO** (SUPER_JUMP_ENABLED stays off). At 32 seeds arm B fails the 5 pp bar on all 3 seed bases (1, 1001, 2002), but only by 1 to 2 heroes each. The 16-seed 2002 trio shrank: morblass -5.1 and rokcore -5.8 stay past 5 pp on base 2002 only, glimmaw fell to +3.6; on bases 1 and 1001 none of the three is past 5 pp. The one hero that repeats is zephra (-5.1, -5.5 on 1 and 1001, -1.6 on 2002), which is new (it was -4.0 and -4.1 at 16 seeds). So there is no single per-hero lever target (rokcore/morblass: 1 base of 3; zephra: 2 of 3) and a per-hero lever is not built from this.

Setup: arm B as before (CHANCE_PM 20, 300-540 px; SUPER_JUMP_ENABLED and ARCADE_AI_SUPER_JUMP_ON flipped locally, rokcore cooldown 240 / recovery 12 as on main) vs a flags-off run of the same seeds, `ARCADE_HARD_PARAMS.seeds` raised to 32 locally (all edits reverted, nothing committed in src or tools). 8832 matches per run. Delta = on minus off win rate, pp (measured, one deterministic run per cell).

| seed base | heroes beyond 5 pp | worst deltas | morblass | glimmaw | rokcore |
|---|---|---|---|---|---|
| 1 | 1 | zephra -5.1, nykra +3.8, abyssor +3.2 | -2.7 | -1.3 | -2.8 |
| 1001 | 1 | zephra -5.5, brazgor +3.6, ouroth +3.5 | -0.8 | +1.7 | -0.7 |
| 2002 | 2 | rokcore -5.8, morblass -5.1, glimmaw +3.6 | -5.1 | +3.6 | -5.8 |

Commands (per base S in 1 1001 2002, run once with the flags off and once on):
`corepack pnpm exec tsx tools/sim/balance.ts --ruleset arcade --roster full --ai-level hard --seed S --out <file>` (the same as `balance:compare`); deltas computed from the `current.winRates` of the two `--out` files. The rc=1 of the off runs is the comparison to the 16-seed baseline, not a failure.
