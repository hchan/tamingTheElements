---
status: done
added: 2026-12-23
priority: low
size: S
sim: dark
class: balance
parent: super-jump-global-ai-trigger-1223
---
# Super jump AI trigger: re-measure arm B on another seed base

Arm B (CHANCE_PM 20, 300-540 px) passed the 5 pp bar by 0.1 pp (abyssor +4.9) at Hard, 16 seeds. Repeat runs are byte-identical, so noise cannot be measured by rerunning. Add a `--seed` option to balance:compare (tools/sim/balance.ts, report-only runs) and re-measure B on 2 other seed bases or with 32 seeds before any SUPER_JUMP_ENABLED flip.

## Outcome

Added `--seed <base>` to `balance:compare` (tools/sim/balance.ts: `parseSeedBase`, `withSeedBase`; report-only, `balance:record` refuses it; the default leaves the params object identical so baselines stay byte-identical). Test: `tests/repo/balance-seed-flag.test.ts` (8 of 9 cases fail on main).

Measurement: arm B (CHANCE_PM 20, 300-540 px; SUPER_JUMP_ENABLED and ARCADE_AI_SUPER_JUMP_ON flipped locally, reverted; rokcore cooldown 240 and recovery 12 as on main), `balance:compare --ruleset arcade --roster full --ai-level hard --seed S`, 16 seeds. Each new seed base has its own flags-off run (not the seed-1 baseline); delta = on minus off, pp (estimates). Seed base 1 is the original arm B run against the recorded baseline.

| seed base | heroes beyond 5 pp | worst deltas |
|---|---|---|
| 1 (original) | 0 | abyssor +4.9, glimmaw -4.4, zephra -4.0, nykra +3.5 |
| 1001 | 0 | brazgor +4.9, ouroth +4.1, zephra -4.1, sindarosa -3.8 |
| 2002 | 3 | morblass -5.7, glimmaw +5.5, rokcore -5.4, cyclonius -4.0 |

Verdict: **NO-GO to flip SUPER_JUMP_ENABLED**. Arm B passes the 5 pp bar on 2 of 3 seed bases but fails on 2002 (morblass, glimmaw, rokcore). The worst hero changes with the seed base, so the 4.9 pp readings are noise-level and the trigger does not hold a 5 pp bar reliably at 16 seeds. Flags stay off, no SIM_VERSION bump, baselines untouched. Follow-up: super-jump-arm-b-32-seeds-1223.
