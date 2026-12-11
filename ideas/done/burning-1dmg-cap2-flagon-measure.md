---
status: done
added: 2026-12-11
priority: medium
---

# Burning 1 dmg / stack cap 2 vs flag-on control, 2v2 (measurement only, no sim change)

Closes the owed "1 dmg cap-2 mix + 16-seed flag-on 2v2 control" from [hot-dot-abilities](../brainstorm/hot-dot-abilities.md) (Progress 2026-12-10). Tree at fdc1d06f3: burning is `OT_SPECS[0]` in `src/core/data/arcade.ts` (amount 2 per pulse, 25-tick period, 100 ticks, `maxStacks` 3, stack refresh); `withOverTime` is not enabled by `tools/sim/run-match-sim.ts`, so both arms below force it on.

## What was compared

- **control** = `withOverTime` on, burning as in the tree (amount 2, cap 3). The flag-on control on the same seeds.
- **exp** = `withOverTime` on, burning amount 1, `maxStacks` 2 (1 HP floor already in the tree).
- Arcade, 2v2, full roster (24 heroes), 16 seeds, two seed sets (`--seed 1` and `--seed 2`), scripted agents, AI level 3, 4416 matches per run. Win rate is tournament win rate (%); shift = exp mean minus control mean; flagged at |shift| >= 5 pp. 1v1 not run (not asked).

## Method (scratch, hook reverted before commit)

A one-line env hook in `run-match-sim.ts` (`TTE_MEASURE_OT=1` adds `withOverTime: true`) and `.scratch/run.ts`, which sets `OT_SPECS[0].maxStacks = $TTE_CAP` and `.amount = $TTE_AMT`, then calls `main()` of `tools/sim/run-match.ts`. Run through cpu-slot (`TTE_CPU_SLOT_LONG=1`, `TTE_CPU_SLOT_NO_CANCEL=1`), two arms in parallel per seed set:

```
TTE_MEASURE_OT=1 TTE_CAP=2 TTE_AMT=1 tsx .scratch/run.ts --tournament --ruleset arcade --team-size 2 --seeds 16 --seed {1|2} --roster full --json   # exp
TTE_MEASURE_OT=1 tsx .scratch/run.ts --tournament --ruleset arcade --team-size 2 --seeds 16 --seed {1|2} --roster full --json                      # control
```

## Findings

- One hero at or over 5 pp: **glimmaw -10.1 pp** (control 58.9 to exp 48.8; per set -11.7 and -8.5, same sign). Nobody rises by 5 pp. Next: lavax -3.8, rokcore -3.2, echo +3.1 (all inside about 1.3x the noise).
- Spread (max-min) of the 24 heroes: control 16.6 pp (max glimmaw 58.9, min cyclonius 42.3), exp 12.7 pp (max brazgor 55.5, min cyclonius/sindarosa 42.8). The retune removes the control's glimmaw outlier and tightens the field; glimmaw ends below 50, a mild over-correction.
- Mean absolute shift across the roster 2.0 pp.
- Noise (estimate): mean abs gap between the two seed sets is 3.0 pp for control and 2.4 pp for exp (per-hero, 16 seeds each), so shifts under about 3 pp are noise; the glimmaw shift is about 3x that and agrees across both sets.
- Not measured: an off (flag-off) arm in this run (compare with the 2026-12-10 off numbers in [burning-cap2-1hp-measure](burning-cap2-1hp-measure.md), different seeds/tree, so indicative only), 1v1, cap 1 with 1 dmg.

## GO / NO-GO

**NO-GO by the strict rule (any hero shifting 5 pp or more): glimmaw -10.1 pp.** Reading (estimate, not isolated per ability): the shift is the control's glimmaw outlier (+8 to +16 pp over off in earlier runs) being cut, not a new hero rising, and it is the best mix measured so far (one flagged hero, narrowest spread). If the owner accepts "pulls an outlier down" as not a regression, the follow-up is a 1 dmg cap-3 or amount-1 cap-2 with a longer period arm to land glimmaw near 52-55, plus a 1v1 pass. Flag stays off, no sim change.

## Full table (2v2, sorted by |shift|)

| hero | ctl s1 | ctl s2 | exp s1 | exp s2 | ctl mean | exp mean | shift pp | s1 shift | s2 shift |
|---|---|---|---|---|---|---|---|---|---|
| glimmaw | 62.5 | 55.2 | 50.8 | 46.7 | 58.9 | 48.8 | -10.1 **>=5** | -11.7 | -8.5 |
| lavax | 55.4 | 54.9 | 51.4 | 51.4 | 55.2 | 51.4 | -3.8 | -4.0 | -3.5 |
| rokcore | 54.9 | 53.8 | 52.4 | 50.0 | 54.4 | 51.2 | -3.2 | -2.5 | -3.8 |
| echo | 45.1 | 43.2 | 47.3 | 47.3 | 44.2 | 47.3 | +3.1 | 2.2 | 4.1 |
| quarrak | 43.5 | 49.5 | 47.6 | 50.8 | 46.5 | 49.2 | +2.7 | 4.1 | 1.3 |
| vortigal | 43.5 | 47.6 | 47.3 | 48.6 | 45.5 | 48.0 | +2.4 | 3.8 | 1.0 |
| zephra | 47.8 | 51.4 | 51.1 | 52.7 | 49.6 | 51.9 | +2.3 | 3.3 | 1.3 |
| sindarosa | 45.9 | 44.3 | 42.1 | 43.5 | 45.1 | 42.8 | -2.3 | -3.8 | -0.8 |
| hyalia | 50.3 | 52.2 | 53.0 | 53.3 | 51.3 | 53.2 | +1.9 | 2.7 | 1.1 |
| morblass | 50.3 | 46.2 | 51.4 | 48.9 | 48.3 | 50.1 | +1.9 | 1.1 | 2.7 |
| umbrel | 46.7 | 47.0 | 49.2 | 47.6 | 46.9 | 48.4 | +1.5 | 2.5 | 0.6 |
| pax | 50.5 | 46.5 | 52.2 | 47.8 | 48.5 | 50.0 | +1.5 | 1.7 | 1.3 |
| brazgor | 56.0 | 52.4 | 55.7 | 55.2 | 54.2 | 55.5 | +1.3 | -0.3 | 2.8 |
| wispera | 51.4 | 59.5 | 52.2 | 56.3 | 55.5 | 54.3 | -1.2 | 0.8 | -3.2 |
| ishimi | 45.9 | 51.4 | 48.6 | 51.1 | 48.6 | 49.9 | +1.2 | 2.7 | -0.3 |
| treenoc | 45.1 | 43.5 | 43.8 | 42.4 | 44.3 | 43.1 | -1.2 | -1.3 | -1.1 |
| curomo | 50.0 | 49.2 | 51.9 | 49.5 | 49.6 | 50.7 | +1.1 | 1.9 | 0.3 |
| durrok | 51.6 | 51.9 | 53.3 | 52.2 | 51.8 | 52.8 | +1.0 | 1.7 | 0.3 |
| kindrel | 50.0 | 55.2 | 48.4 | 54.9 | 52.6 | 51.7 | -0.9 | -1.6 | -0.3 |
| cyclonius | 41.6 | 42.9 | 40.8 | 45.1 | 42.3 | 43.0 | +0.7 | -0.8 | 2.2 |
| fiara | 57.6 | 51.6 | 56.3 | 51.6 | 54.6 | 54.0 | -0.6 | -1.3 | 0.0 |
| ouroth | 54.9 | 53.0 | 52.4 | 56.5 | 54.0 | 54.5 | +0.5 | -2.5 | 3.5 |
| nykra | 46.5 | 45.4 | 46.7 | 45.9 | 46.0 | 46.3 | +0.3 | 0.2 | 0.5 |
| abyssor | 53.0 | 52.4 | 54.3 | 50.8 | 52.7 | 52.5 | -0.2 | 1.3 | -1.6 |
- control: max 58.9, min 42.3, spread 16.6pp
- exp: max 55.5, min 42.8, spread 12.7pp
- seed-set noise (mean abs gap ctl s1 vs s2): 3.0pp; exp s1 vs s2: 2.4pp
- mean abs shift 2.0pp; sign-agreement for >=5: glimmaw:agree
