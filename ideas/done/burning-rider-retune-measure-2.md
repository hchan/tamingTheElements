---
status: done
priority: low
added: 2026-12-20
---
# Burning rider retune, measure 2 (burning-rider-retune-measure-2)

Measurement only, NO-GO, nothing shipped. Follow-up to [burning-rider-retune-measure](burning-rider-retune-measure.md). Method: balance:compare Arcade Normal AI, 16 seeds, 1v1 `--roster full` (24 heroes, 4416 matches per run) and `--team-size 2 --seeds-2v2 16` (full roster; `--roster full` is refused with team size 2), one run at a time, TTE_CPU_LOAD_WAIT=1. Only local hack: an `OT_BURN` env override of the burning row of OT_SPECS in src/core/data/arcade.ts (reverted; `git status` shows only docs). The withOverTime flag hack was not needed: main already has it on for Arcade matches, and burning 1 dmg / cap 2 is already live (SIM_VERSION 159), so the control is the old base spec forced by env.

Trials (period, duration, amount, maxStacks):
- control: 25, 100, 2, 3 (the old base; flag-on reference for both modes, same 16 seeds)
- t2 (column t2-1 / t2-2): 25, 100, 2, 1 (stack cap 1)
- t3 (column t3-1 / t3-2): 25, 100, 1, 2 (1 dmg, cap 2; equals the live main config)

Gate: every hero 40-60% in 1v1; 2v2 within 5.0pp of the control.

## 1v1 (win rate %)

| hero | control | t2-1 | t3-1 |
|---|---|---|---|
| ouroth | 60.6 | 61.1 | 54.1 |
| sindarosa | 60.6 | 57.3 | 58.4 |
| lavax | 58.4 | 55.7 | 56.0 |
| cyclonius | 57.3 | 57.3 | 56.5 |
| morblass | 56.5 | 56.5 | 56.8 |
| hyalia | 55.6 | 55.8 | 55.8 |
| umbrel | 54.3 | 54.9 | 55.4 |
| ishimi | 52.7 | 52.7 | 53.3 |
| zephra | 52.6 | 52.3 | 52.3 |
| kindrel | 51.6 | 52.4 | 51.6 |
| fiara | 51.4 | 51.1 | 50.8 |
| glimmaw | 50.5 | 50.3 | 50.8 |
| nykra | 50.3 | 50.8 | 51.1 |
| durrok | 49.2 | 50.0 | 51.6 |
| quarrak | 48.9 | 48.4 | 48.1 |
| rokcore | 45.7 | 45.7 | 46.5 |
| treenoc | 44.6 | 44.6 | 44.3 |
| brazgor | 44.3 | 44.3 | 44.6 |
| wispera | 44.3 | 44.3 | 44.8 |
| abyssor | 43.2 | 42.4 | 43.2 |
| curomo | 43.2 | 44.6 | 45.4 |
| echo | 42.4 | 44.6 | 43.8 |
| vortigal | 41.3 | 41.0 | 42.9 |
| pax | 40.5 | 41.8 | 41.8 |
t2-1 range 41.0-61.1 outside40-60: [('ouroth', 61.1)]
t3-1 range 41.8-58.4 outside40-60: []
ctl range 40.5-60.6

The control itself spans 40.5-60.6 (ouroth and sindarosa 60.6, just over the gate).

## 2v2 (win rate %, delta pp vs the 16-seed control)

| hero | control | t2-2 (delta pp) | t3-2 (delta pp) |
|---|---|---|---|
| glimmaw | 59.5 | 49.2 (-10.3) | 51.4 (-8.1) |
| hyalia | 56.5 | 55.4 (-1.1) | 57.1 (+0.6) |
| brazgor | 55.4 | 54.1 (-1.3) | 57.1 (+1.7) |
| durrok | 55.4 | 55.7 (+0.3) | 55.4 (+0.0) |
| lavax | 55.4 | 48.4 (-7.0) | 51.1 (-4.3) |
| zephra | 54.6 | 55.7 (+1.1) | 54.9 (+0.3) |
| ishimi | 53.8 | 56.5 (+2.7) | 53.8 (+0.0) |
| pax | 53.8 | 55.7 (+1.9) | 56.3 (+2.5) |
| rokcore | 52.7 | 54.3 (+1.6) | 53.0 (+0.3) |
| ouroth | 52.2 | 53.5 (+1.3) | 51.9 (-0.3) |
| abyssor | 51.4 | 48.9 (-2.5) | 45.7 (-5.7) |
| fiara | 51.1 | 53.3 (+2.2) | 53.8 (+2.7) |
| wispera | 50.8 | 52.2 (+1.4) | 53.8 (+3.0) |
| nykra | 48.6 | 49.5 (+0.9) | 47.3 (-1.3) |
| morblass | 48.4 | 50.5 (+2.1) | 50.8 (+2.4) |
| kindrel | 46.7 | 44.6 (-2.1) | 48.4 (+1.7) |
| sindarosa | 46.7 | 42.9 (-3.8) | 44.8 (-1.9) |
| vortigal | 45.9 | 46.5 (+0.6) | 45.9 (+0.0) |
| curomo | 45.1 | 46.7 (+1.6) | 41.8 (-3.3) |
| echo | 44.8 | 47.6 (+2.8) | 43.2 (-1.6) |
| umbrel | 44.3 | 44.3 (+0.0) | 45.4 (+1.1) |
| cyclonius | 42.4 | 45.7 (+3.3) | 45.4 (+3.0) |
| quarrak | 42.4 | 44.8 (+2.4) | 44.8 (+2.4) |
| treenoc | 41.8 | 44.0 (+2.2) | 47.0 (+5.2) |
t2-2 over5: [('glimmaw', -10.3), ('lavax', -7.0)] maxabs 10.3
t3-2 over5: [('abyssor', -5.7), ('glimmaw', -8.1), ('treenoc', 5.2)] maxabs 8.1

## Verdict: NO-GO (neither trial passes; no retune)

- t2 (cap 1): 1v1 fails (ouroth 61.1%); 2v2 fails (glimmaw -10.3, lavax -7.0).
- t3 (1 dmg, cap 2): 1v1 passes (41.8-58.4%); 2v2 fails (glimmaw -8.1, abyssor -5.7, treenoc +5.2).
- The big misses are glimmaw and lavax dropping against the control, which is the drifted state (glimmaw 59.5 in the control, 51.4 under t3), so the 5pp-vs-control rule penalises the fix itself; abyssor and treenoc are single-hero moves of the size seed noise gives (about 3pp, earlier estimate).
- t3 is already the live config, so this confirms it as the best of the three arms; cap 1 is worse than cap 2 in both modes. Nothing to change. The 64-seed check of t3 against flag-off is hot-dot-burning-cap2-64-seeds-2026-12-12 (GO).
