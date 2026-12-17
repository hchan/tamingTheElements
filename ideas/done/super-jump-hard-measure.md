---
status: done
priority: medium
added: 2026-12-10
---
# Super jump at Hard: balance measurement

Goal: measure the super jump (sim `SUPER_JUMP_ENABLED` and AI `ARCADE_AI_SUPER_JUMP_ON`, both forced true locally, reverted; no retune, no baseline recorded, no SIM_VERSION bump) against the flags-off Hard baseline `tests/fixtures/balance/arcade-hard-baseline.json`, using `pnpm balance:compare --ruleset arcade --roster full --ai-level hard` (1v1 full roster). Parent: [mvc-dash-roll-cancel](../in-progress/mvc-dash-roll-cancel.md).

Judging note: heroes inside 40-60% is not achievable at Hard (baseline spans 9.5% to 85.1%), so the verdict is judged on delta versus the flags-off Hard baseline (5.0 pp tolerance), not on the 40-60% band.

Numbers below are measurement (one run, tolerance 5.0 pp):

| hero | base | now | delta | past 5 pp |
|---|---|---|---|---|
| morblass | 42.9 | 24.5 | -18.4 | yes |
| lavax | 38.9 | 22.3 | -16.6 | yes |
| quarrak | 9.5 | 24.5 | +15.0 | yes |
| umbrel | 28.5 | 43.2 | +14.7 | yes |
| rokcore | 27.2 | 18.2 | -9.0 | yes |
| zephra | 20.1 | 12.5 | -7.6 | yes |
| hyalia | 17.7 | 25.0 | +7.3 | yes |
| fiara | 42.1 | 35.6 | -6.5 | yes |
| abyssor | 63.3 | 69.6 | +6.3 | yes |
| sindarosa | 22.8 | 17.7 | -5.1 | yes |
| wispera | 78.8 | 82.9 | +4.1 | no |
| brazgor | 78.8 | 82.6 | +3.8 | no |
| nykra | 64.1 | 67.4 | +3.3 | no |
| ouroth | 74.5 | 77.7 | +3.2 | no |
| vortigal | 52.2 | 54.9 | +2.7 | no |
| durrok | 63.3 | 65.8 | +2.5 | no |
| pax | 82.1 | 84.2 | +2.1 | no |
| cyclonius | 19.3 | 17.4 | -1.9 | no |
| ishimi | 41.8 | 39.9 | -1.9 | no |
| curomo | 80.4 | 81.8 | +1.4 | no |
| treenoc | 76.9 | 78.3 | +1.4 | no |
| echo | 85.1 | 85.9 | +0.8 | no |
| kindrel | 54.6 | 53.8 | -0.8 | no |
| glimmaw | 35.1 | 34.5 | -0.6 | no |

Other: stalemates 0 -> 0, timeouts 0 -> 0; melee vs ranged 90.6% -> 95.5% (+4.9 pp, report only).

Verdict (measurement): NO-GO. 10 of 24 heroes moved past 5 pp (largest morblass -18.4, lavax -16.6, quarrak +15.0, umbrel +14.7), the same heroes that moved most in the Normal run ([super-jump-balance-measure-slice](super-jump-balance-measure-slice.md): lavax, morblass, umbrel, quarrak, hyalia, rokcore, fiara). Hard's once-per-150-tick window did not make it safe. The melee-over-ranged gap widened. Remaining: retune (reach, cooldown or AI use rate), re-measure, then go-live with a SIM_VERSION bump and baseline re-record.
