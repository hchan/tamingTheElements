---
status: done
added: 2026-12-11
priority: medium
---

# Burning 1 dmg / stack cap 1, flag-on vs flag-off, 2v2 (measurement only, no sim change)

Closes the never-measured "t2" (stack cap 1) of [burning-rider-retune-measure](burning-rider-retune-measure.md), against the reference of [burning-1dmg-cap2-flagon-measure](burning-1dmg-cap2-flagon-measure.md). Feeds [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Flag stays dark, no source change, no SIM_VERSION bump, no golden or baseline re-record.

## What was compared (all measurement)

- **off** = flag off (default). **ctl** = `withOverTime` on, burning as in the tree (amount 2, cap 3). **cap1** = `withOverTime` on, burning amount 1, `maxStacks` 1 (25-tick period, 100 ticks).
- Arcade, 2v2, full roster (24 heroes), 16 seeds, seed sets 1 and 2, scripted agents, AI level 3, 4416 matches per run, 6 runs. Tournament win rate (%), mean of the two sets.
- Tree: main at c7e7fa597. src/core changed since the cap 2 run (fdc1d06f3), so the ctl here (glimmaw 66.2) is not the cap 2 run's ctl (58.9); compare within this table only.

## Method (scratch, hook reverted, nothing in source)

A temporary one-line env hook in `tools/sim/run-match-sim.ts` (`TTE_MEASURE_OT=1` adds `withOverTime: true`, reverted) and `.scratch/run.ts` setting `OT_SPECS[0].maxStacks=$TTE_CAP`, `.amount=$TTE_AMT`, then `main()` of `tools/sim/run-match.ts`, through cpu-slot (`TTE_CPU_SLOT_LONG=1 TTE_CPU_SLOT_NO_CANCEL=1 TTE_CPU_LOAD_WAIT=1`), two seed sets in parallel:

```
TTE_MEASURE_OT=1 TTE_CAP=1 TTE_AMT=1 tsx .scratch/run.ts --tournament --ruleset arcade --team-size 2 --seeds 16 --seed {1|2} --roster full --json   # cap1
TTE_MEASURE_OT=1 tsx .scratch/run.ts ... (same args)   # ctl
tsx .scratch/run.ts ... (same args)                    # off
```

## Findings

- Vs **off** three heroes reach 5 pp: ishimi +7.0, hyalia +5.1, treenoc -5.0. The same heroes already move in ctl (ishimi +6.2, hyalia +4.2, treenoc -6.0 vs off) and cap1 differs from ctl by under 1.1 pp on them, so this is the flag's other riders (venom, mending), not burning (estimate).
- Vs **ctl** (the cap 2 run's rule): only glimmaw reaches 5 pp (-5.3, ctl 66.2 to cap1 61.0). Next: lavax -3.6, ouroth -3.1, echo +1.5.
- glimmaw: off 58.9, ctl 66.2, cap1 61.0 (+2.1 vs off). It stays the top hero, 11 pp over 50; the cap 2 overshoot below 50 does not repeat.
- Spread (sd / min / max, pp): off 5.5 / 36.7 morblass / 59.3 abyssor (spread 22.7); ctl 7.0 / 36.5 morblass / 66.2 glimmaw (29.7); cap1 6.1 / 37.0 morblass / 61.0 glimmaw (24.0). Cap 1 removes most of the flag-on spread growth (1.3 pp over off).
- Mean abs shift: cap1 vs off 2.2 pp, vs ctl 1.2 pp. Seed-set noise (mean abs gap s1 vs s2, estimate): off 2.3, ctl 2.6, cap1 2.7 pp, so shifts under about 3 pp are noise.
- Not measured: 1v1, Normal AI via balance:compare, other cap/amount mixes.

## GO / NO-GO

**NO-GO by the strict rule** (any hero shifting 5 pp or more vs the flag-on control: glimmaw -5.3; vs off: ishimi, hyalia, treenoc, driven by other riders). The glimmaw >= 50 criterion passes (61.0). Reading (estimate): cap 1 is milder than cap 2 (glimmaw lands 61.0 rather than 48.8) and pulls the burning outlier most of the way to off (+2.1 pp); a point between cap 1 and the cap 2 mix (for example amount 1 cap 2 with a longer period) might land glimmaw near 52-55 (untested). Flag stays off.

## Full table (2v2, sorted by |cap1 - off|)

| hero | off mean | ctl mean | cap1 s1 | cap1 s2 | cap1 mean | d vs off | d vs ctl |
|---|---|---|---|---|---|---|---|
| ishimi | 46.3 | 52.5 | 53.3 | 53.3 | 53.3 | +7.0 **>=5** | +0.9 |
| hyalia | 51.3 | 55.5 | 55.6 | 57.1 | 56.4 | +5.1 **>=5** | +0.8 |
| treenoc | 45.8 | 39.8 | 41.3 | 40.2 | 40.8 | -5.0 **>=5** | +1.0 |
| fiara | 50.4 | 53.5 | 56.3 | 52.2 | 54.3 | +3.8 | +0.7 |
| vortigal | 47.5 | 44.0 | 43.5 | 45.4 | 44.5 | -3.0 | +0.5 |
| wispera | 54.4 | 50.5 | 48.6 | 54.6 | 51.6 | -2.8 | +1.1 |
| curomo | 54.5 | 51.1 | 51.4 | 52.7 | 52.0 | -2.5 | +0.9 |
| sindarosa | 46.3 | 45.0 | 43.5 | 44.6 | 44.0 | -2.3 | -0.9 |
| quarrak | 46.2 | 42.8 | 44.0 | 44.0 | 44.0 | -2.2 | +1.2 |
| glimmaw | 58.9 | 66.2 | 62.1 | 59.8 | 61.0 | +2.1 | -5.3 |
| lavax | 53.2 | 58.8 | 53.0 | 57.3 | 55.1 | +2.0 | -3.6 |
| rokcore | 53.3 | 54.6 | 54.6 | 55.7 | 55.2 | +1.9 | +0.5 |
| abyssor | 59.3 | 56.5 | 55.7 | 59.2 | 57.5 | -1.9 | +1.0 |
| umbrel | 47.5 | 45.6 | 44.8 | 46.7 | 45.8 | -1.8 | +0.1 |
| echo | 45.5 | 45.8 | 46.2 | 48.4 | 47.3 | +1.8 | +1.5 |
| pax | 47.6 | 45.4 | 47.6 | 44.6 | 46.1 | -1.5 | +0.7 |
| brazgor | 59.2 | 61.1 | 63.0 | 57.7 | 60.3 | +1.1 | -0.8 |
| ouroth | 54.6 | 56.6 | 57.1 | 49.9 | 53.5 | -1.1 | -3.1 |
| cyclonius | 49.2 | 47.3 | 47.0 | 49.5 | 48.3 | -0.9 | +1.0 |
| kindrel | 54.4 | 54.1 | 54.6 | 52.4 | 53.5 | -0.9 | -0.6 |
| zephra | 44.5 | 44.9 | 42.9 | 47.8 | 45.3 | +0.8 | +0.5 |
| nykra | 51.0 | 49.9 | 50.3 | 50.3 | 50.3 | -0.8 | +0.4 |
| durrok | 42.5 | 42.0 | 44.0 | 42.4 | 43.2 | +0.7 | +1.2 |
| morblass | 36.7 | 36.5 | 39.7 | 34.2 | 37.0 | +0.3 | +0.4 |
- off: sd 5.5, min 36.7 (morblass), max 59.3 (abyssor), spread 22.7 pp
- ctl: sd 7.0, min 36.5 (morblass), max 66.2 (glimmaw), spread 29.7 pp
- cap1: sd 6.1, min 37.0 (morblass), max 61.0 (glimmaw), spread 24.0 pp
- glimmaw: off 58.9, ctl 66.2, cap1 61.0
- mean abs shift cap1 vs off 2.2, vs ctl 1.2
- seed-set gap (mean abs s1 vs s2): off 2.3, ctl 2.6, cap1 2.7
