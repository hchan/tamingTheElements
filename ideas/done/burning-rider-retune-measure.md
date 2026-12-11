---
status: done
priority: low
added: 2026-12-10
---
# Burning rider retune, flag-on measure (burning-rider-retune-measure)

Measurement only, NO-GO, no retune shipped, withOverTime stays off on main. Local hacks (all reverted, nothing committed but this file): withOverTime forced on in run-match-sim.ts, 2v2 seeds 8 to 16, an env override of OT_SPECS[burning]. balance:compare arcade Normal AI, 16 seeds, 1v1 `--roster full` and `--team-size 2`, one run at a time with TTE_CPU_LOAD_WAIT=1. Deltas are the tool's, vs the committed (flag-off) baselines; the 2v2 baseline was recorded at 8 seeds, so 2v2 deltas carry extra noise.

Trials (OT_SPECS[burning] = period, duration, amount, maxStacks):
- base: 25, 100, 2, 3 (current, 6 per pulse max)
- t1: 25, 100, 1, 3 (1 dmg per pulse, 3 max per pulse)
- t2: 25, 100, 2, 1 (stack cap 1): NOT measured. The run was stopped after the coordinator asked to finish; t2-1v1 was still running.

| hero | mode | base | t1 |
|---|---|---|---|
| lavax | 1v1 | 66.3% (+11.4) | 58.2% (+3.3) |
| ouroth | 1v1 | 61.4% (+7.1) | 58.4% (+4.1) |
| sindarosa | 1v1 | 59.9% (+4.9) | 58.3% (+3.3) |
| ishimi | 1v1 | 54.6% (+1.9) | 56.0% (+3.3) |
| hyalia | 1v1 | 57.1% (+3.0) | 57.1% (+3.0) |
| abyssor | 1v1 | 39.9% (-2.5) | 39.9% (-2.5) |
| glimmaw | 2v2 | 62.5% (+16.3) | 55.7% (+9.5) |
| quarrak | 2v2 | 43.5% (-11.9) | 46.5% (-8.9) |
| lavax | 2v2 | 55.4% (+8.1) | 50.8% (+3.5) |
| vortigal | 2v2 | 43.5% (-7.6) | 46.2% (-4.9) |
| wispera | 2v2 | 51.4% (-6.2) | 49.7% (-7.9) |
| echo | 2v2 | 45.1% (-7.1) | 45.9% (-6.3) |
| abyssor | 2v2 | 53.0% (+5.2) | 53.3% (+5.5) |

Gate: every hero 40-60% in 1v1, 2v2 within 5.0pp of baseline.
- t1 1v1: 39.9 to 58.4% (max ouroth 58.4); only abyssor sits at 39.9, identical in base, so not caused by burning. Passes in spirit.
- t1 2v2: glimmaw +9.5, quarrak -8.9, wispera -7.9, echo -6.3, abyssor +5.5 exceed 5.0pp. Fails.

Verdict: NO-GO (no retune). The lever is real in 1v1 and 2v2 (1 dmg per pulse roughly halves the lavax, glimmaw and lavax-2v2 drift: lavax +11.4 to +3.3, glimmaw +16.3 to +9.5), but glimmaw 2v2 stays +9.5pp. The remaining 2v2 misses (quarrak, wispera, echo, abyssor) are present in base too and look like 8-seed baseline noise plus other riders, not burning.

Next: measure t2 (stack cap 1) and a 1 dmg, cap 2 mix, with a flag-on control run as the 2v2 reference (same 16 seeds) instead of the 8-seed committed baseline.
