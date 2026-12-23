---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
parent: signature-slot3-rokcore
---
# Rokcore Stone Husk retune measure

Goal: the Husk flip was NO-GO at SIM_VERSION 174 (rokcore 46.5% -> 54.3% in 1v1, +7.8 pp, bar 5 pp; record on branch rokcore-nogo-record-1223, `ideas/done/signature-slot3-rokcore-flip-1223.md`). Measure at most 3 retune arms locally (shorter life, longer cooldown, both) with `balance:compare --ruleset arcade`, 1v1 16 seeds, 2v2 only for a 1v1 pass. Measure only; every src change is reverted; the flip is a later slice. Parent: [signature-slot3-rokcore](../brainstorm/signature-slot3-rokcore.md).

## Method (measurements, 2026-12-23, main c95ebb4b9, SIM_VERSION 174)

Local edits only, all reverted (`git diff main -- src` empty): `STONE_SHELL_ENABLED` and `ARCADE_AI_SHELL_ON` true, plus the arm constants in `src/core/data/arcade-traps.ts`. Each arm compared (`balance:compare --ruleset arcade --baseline <flag-off record>`) against a flag-off record of the same tree (`--record --baseline .scratch/...`); a flag-off rerun against that record gave all +0.0 pp (determinism check). 1v1 is the default 24-hero 16-seed run (4416 matches); 2v2 is `--team-size 2` at the default 8 seeds (2208 matches). Baseline: life 300, cooldown 650, hp 40.

## Results (measurements)

| Arm | Life / cooldown (ticks) | 1v1 rokcore | 1v1 max other hero | 1v1 stalemates / timeouts | 2v2 rokcore | 2v2 max other hero |
|---|---|---|---|---|---|---|
| Prior flip (record) | 300 / 650 | +7.8 pp (FAIL) | -1.3 pp | 1 -> 1 / 0 -> 0 | not run | not run |
| A | 150 / 650 | +1.6 pp | +1.1 pp (brazgor) | 1 -> 1 / 0 -> 0 | +1.7 pp | +3.8 pp (kindrel) |
| B | 300 / 1000 | +4.3 pp | -2.4 pp (durrok) | 1 -> 1 / 0 -> 0 | not run | not run |
| C | 150 / 1000 | +3.5 pp | -1.9 pp (kindrel) | 1 -> 1 / 0 -> 0 | not run | not run |

2v2 stalemates 0 -> 0, timeouts 0 -> 0 for arm A.

Reading: all three arms are under the 5 pp bar in 1v1; A is the cleanest. B is only 0.7 pp under the bar. C (both) reads higher than A, so 16-seed noise (about 2.6 pp standard error per hero) is as large as the arm differences: the ranking A < C < B is not proven, only that every arm is inside the bar. 2v2 at 8 seeds is noisier still (kindrel +3.8 pp for A with nothing changed for kindrel); the earlier 64-seed 2v2 measure of the unretuned Husk was +1.7 pp.

## Outcome

Recommended arm: A, `SHELL_LIFE_TICKS` 300 -> 150 (cooldown stays 650; 1v1 rokcore +1.6 pp, max other +1.1 pp; 2v2 rokcore +1.7 pp, max other +3.8 pp at 8 seeds). Before the flip slice, re-measure arm A at 64 seeds in 1v1 and 2v2 (needs a seeds option or tree copy; 1v1 seeds are fixed at 16 in `FULL_PARAMS`); the flip slice also carries the SIM_VERSION bump and golden and baseline re-record. Scratch outputs: `.scratch/rokcore-husk/` (uncommitted).
