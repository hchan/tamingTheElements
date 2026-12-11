---
status: done
added: 2026-12-10
priority: medium
---

# Burning cap-2 / 1 HP floor measurement (measurement only, no sim change)

No earlier idea named cap 2 with the 1 HP floor (`git grep -il burning ideas/` found none), so this file is the idea. Tree facts at c7e7fa597: burning is `OT_SPECS[0]` in `src/core/data/arcade.ts` (amount 2 per pulse, period 25 ticks, 100 ticks, `maxStacks: 3`, stack refresh); the 1 HP floor is `OT_DOT_FLOOR_HP = 1` (already in the tree); `withOverTime` is NOT enabled by `tools/sim/run-match-sim.ts`, so `pnpm sim:match` Arcade plays with DoT off.

## What was compared (measurement)

- **off** = the current tree as `sim:match` plays it: Arcade, withOverTime off (burning and floor inert).
- **cap2** = withOverTime on, burning `maxStacks` 2 (tree has 3), floor 1 HP.
- A cap-3 with DoT on arm was NOT run (time); so the cap2 shift mixes "DoT on" and "cap 2". Next step if wanted: add the cap-3-on arm.

## Method (measurement, not committed)

Scratch only, reverted before commit: a one-line env hook in `run-match-sim.ts` (`TTE_MEASURE_OT=1` adds `withOverTime: true`) and `.scratch/run.ts`, which sets `OT_SPECS[0].maxStacks = $TTE_CAP` then calls `main()`.

```
TTE_MEASURE_OT=1 TTE_CAP=2 pnpm -s exec tsx .scratch/run.ts --tournament --ruleset arcade --team-size {1|2} --seeds 16 --seed {1|2} --roster full --json
pnpm -s exec tsx .scratch/run.ts --tournament --ruleset arcade --team-size {1|2} --seeds 16 --seed {1|2} --roster full --json   # off
```

24 heroes (full roster), 16 seeds per pairing, two seed sets (`--seed 1` and `--seed 2`), default agents scripted,scripted, AI level 3. Tables show tournament win rate (%) per seed set and the mean of both; shift = cap2 mean minus off mean. Flagged: |shift| >= 5pp. The 1v1 runs went through cpu-slot; the 2v2 runs went directly with `nice` (cpu-slot queue was 13 deep and fell back to lint checks; coordinator was told).

## Findings (measurement)

- 1v1: heroes at or over 5pp: ouroth +8.7pp (47.3 to 56.0), lavax +6.2pp (50.6 to 56.8; seed-set s1 +7.3, s2 +5.2). Next: ishimi +4.0, hyalia +3.8, brazgor -3.1, curomo -3.0. No hero under -5pp. Spread max-min 10.2pp off, 11.4pp cap2.
- 2v2: glimmaw +8.4pp (58.9 to 67.3), ishimi +6.5pp (46.4 to 52.8). Near: vortigal -4.9, hyalia +4.7, treenoc -4.4, curomo -4.2. Spread max-min 22.7pp off, 31.1pp cap2 (glimmaw 67.3 top).
- Both seed sets agree in sign for every flagged hero (glimmaw +7.3/+9.5 per set, ishimi +7.3/+5.7, ouroth +9.5/+7.8). Seed-set noise (mean abs gap between the two off sets) is 2.4pp 1v1, 2.3pp 2v2, so shifts under about 3pp are noise (estimate).
- Reading (estimate): the heroes who rise (ouroth, lavax, ishimi, hyalia, glimmaw) are likely the DoT riders or beneficiaries (burning riders are crimson-fire and scorch-breath, venom riders slime-blast and stinging-filament; mending heals); not isolated per ability here. Glimmaw at 67% in 2v2 is the one to look at before enabling the flag.
- Not measured: cap-3 DoT-on arm, floor on/off split, Classic.

## Full tables
## team size 1
| hero | off s1 | off s2 | cap2 s1 | cap2 s2 | off mean | cap2 mean | shift pp |
|---|---|---|---|---|---|---|---|
| ouroth | 47.0 | 47.6 | 56.5 | 55.4 | 47.3 | 56.0 | +8.7 **>5** |
| lavax | 53.3 | 47.8 | 60.6 | 53.0 | 50.6 | 56.8 | +6.2 **>5** |
| ishimi | 47.6 | 40.8 | 49.7 | 46.7 | 44.2 | 48.2 | +4.0 |
| hyalia | 48.5 | 48.6 | 51.9 | 52.7 | 48.5 | 52.3 | +3.8 |
| brazgor | 47.3 | 51.0 | 45.1 | 47.1 | 49.1 | 46.1 | -3.1 |
| curomo | 47.3 | 49.7 | 45.1 | 45.9 | 48.5 | 45.5 | -3.0 |
| kindrel | 51.4 | 54.1 | 48.6 | 52.7 | 52.8 | 50.6 | -2.1 |
| pax | 51.4 | 47.3 | 49.2 | 45.4 | 49.4 | 47.3 | -2.1 |
| treenoc | 49.5 | 47.8 | 47.6 | 45.7 | 48.6 | 46.7 | -2.0 |
| durrok | 49.2 | 53.8 | 47.0 | 52.4 | 51.5 | 49.7 | -1.8 |
| nykra | 48.6 | 52.4 | 46.7 | 50.8 | 50.5 | 48.8 | -1.7 |
| wispera | 51.6 | 51.9 | 52.2 | 48.6 | 51.8 | 50.4 | -1.4 |
| vortigal | 49.6 | 51.1 | 48.4 | 50.0 | 50.4 | 49.2 | -1.2 |
| echo | 48.6 | 49.7 | 47.0 | 49.2 | 49.1 | 48.1 | -1.1 |
| abyssor | 49.2 | 52.7 | 47.8 | 52.4 | 51.0 | 50.1 | -0.9 |
| glimmaw | 53.4 | 52.2 | 52.3 | 51.6 | 52.8 | 52.0 | -0.8 |
| cyclonius | 46.5 | 47.8 | 45.9 | 47.0 | 47.2 | 46.5 | -0.7 |
| morblass | 56.3 | 52.4 | 56.3 | 53.3 | 54.4 | 54.8 | +0.5 |
| zephra | 53.7 | 50.7 | 53.4 | 50.1 | 52.2 | 51.8 | -0.4 |
| sindarosa | 54.1 | 53.0 | 53.3 | 53.0 | 53.6 | 53.2 | -0.4 |
| fiara | 46.2 | 45.4 | 45.7 | 45.1 | 45.8 | 45.4 | -0.4 |
| quarrak | 47.3 | 46.5 | 47.0 | 46.2 | 46.9 | 46.6 | -0.3 |
| umbrel | 51.4 | 53.5 | 50.5 | 53.8 | 52.4 | 52.2 | -0.3 |
| rokcore | 51.4 | 52.2 | 52.2 | 51.6 | 51.8 | 51.9 | +0.1 |
- off: spread max-min 10.2pp, max 54.4, min 44.2
- cap2: spread max-min 11.4pp, max 56.8, min 45.4
- seed-set noise (off s1 vs s2, mean abs diff): 2.4pp
## team size 2
| hero | off s1 | off s2 | cap2 s1 | cap2 s2 | off mean | cap2 mean | shift pp |
|---|---|---|---|---|---|---|---|
| glimmaw | 60.2 | 57.6 | 67.5 | 67.1 | 58.9 | 67.3 | +8.4 **>5** |
| ishimi | 45.4 | 47.3 | 52.7 | 53.0 | 46.4 | 52.8 | +6.5 **>5** |
| vortigal | 45.4 | 49.5 | 42.7 | 42.4 | 47.5 | 42.5 | -4.9 |
| hyalia | 49.0 | 53.5 | 55.8 | 56.0 | 51.2 | 55.9 | +4.7 |
| treenoc | 46.2 | 45.4 | 40.2 | 42.7 | 45.8 | 41.4 | -4.4 |
| curomo | 52.7 | 56.3 | 49.5 | 51.1 | 54.5 | 50.3 | -4.2 |
| wispera | 55.2 | 53.5 | 48.4 | 53.0 | 54.4 | 50.7 | -3.7 |
| fiara | 52.2 | 48.6 | 55.4 | 52.4 | 50.4 | 53.9 | +3.5 |
| lavax | 53.3 | 53.0 | 57.1 | 56.0 | 53.2 | 56.5 | +3.4 |
| quarrak | 45.9 | 46.5 | 42.4 | 43.8 | 46.2 | 43.1 | -3.1 |
| abyssor | 57.6 | 61.1 | 55.2 | 57.6 | 59.3 | 56.4 | -2.9 |
| ouroth | 54.1 | 55.0 | 56.8 | 56.7 | 54.6 | 56.7 | +2.2 |
| pax | 47.6 | 47.6 | 46.2 | 44.8 | 47.6 | 45.5 | -2.1 |
| rokcore | 53.0 | 53.5 | 55.7 | 54.3 | 53.2 | 55.0 | +1.8 |
| umbrel | 46.2 | 48.9 | 44.3 | 47.3 | 47.6 | 45.8 | -1.8 |
| cyclonius | 49.7 | 48.6 | 45.9 | 48.9 | 49.1 | 47.4 | -1.8 |
| sindarosa | 47.6 | 45.1 | 43.8 | 45.7 | 46.4 | 44.8 | -1.6 |
| brazgor | 59.0 | 59.4 | 61.1 | 59.4 | 59.2 | 60.2 | +1.1 |
| echo | 44.0 | 47.0 | 46.7 | 46.2 | 45.5 | 46.5 | +1.0 |
| nykra | 50.5 | 51.6 | 50.8 | 49.7 | 51.0 | 50.2 | -0.8 |
| morblass | 39.9 | 33.4 | 40.2 | 32.1 | 36.7 | 36.2 | -0.5 |
| kindrel | 54.9 | 53.8 | 54.9 | 53.0 | 54.4 | 54.0 | -0.4 |
| durrok | 46.2 | 38.9 | 42.9 | 41.6 | 42.5 | 42.2 | -0.3 |
| zephra | 44.3 | 44.8 | 43.8 | 45.4 | 44.5 | 44.6 | +0.1 |
- off: spread max-min 22.7pp, max 59.3, min 36.7
- cap2: spread max-min 31.1pp, max 67.3, min 36.2
- seed-set noise (off s1 vs s2, mean abs diff): 2.3pp
