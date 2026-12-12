---
status: done
added: 2026-12-11
priority: medium
sim: no
size: S
---

# Burning mild arm (1 dmg, cap 3) in 1v1: measured, GO vs flag-off (no sim change)

Parent: [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Follows [hot-dot-glimmaw-mild-arm](hot-dot-glimmaw-mild-arm.md), which hit glimmaw 52.9 in 2v2 but never ran 1v1. Measurement only: flag stays dark, no source change, no SIM_VERSION bump, no golden or baseline change.

## Method

Tree: main at 078f5c676, tree hash 08b0e6cb1b0dfafb4f0d3db8a6411daa63989a22 (clean worktree). Arcade, 1v1 (`--team-size 1`), full roster (24 heroes), 16 seeds, seed sets 1 and 2 (two processes in parallel per arm), scripted agents, 4416 matches per set, through cpu-slot, same session. Per set:
`TTE_OT=<0|1> [TTE_AMT=1 TTE_CAP=3] tsx tools/ci/cpu-slot.ts -- tsx .scratch/run.ts --tournament --ruleset arcade --team-size 1 --seeds 16 --seed {1|2} --roster full --json`
`.scratch/run.ts` (not committed, gitignored) sets `DEFAULT_SIM_FLAGS.withOverTime = true` when `TTE_OT=1` and overrides `OT_SPECS[0].amount` / `.maxStacks` from `TTE_AMT` / `TTE_CAP` at runtime, then calls `main()` of `tools/sim/run-match.ts` (the old `TTE_MEASURE_OT` source hook is gone, so the script does it all). Arms: **off** (flag off), **ctl** (flag on, burning as in the tree: 2 dmg, cap 3), **a13** (flag on, 1 dmg, cap 3). Win rate (%), mean of the two sets.

## Results

| arm | max (hero) | min (hero) | spread | lavax | ouroth | sindarosa | glimmaw |
|---|---|---|---|---|---|---|---|
| off | 57.4 umbrel | 41.7 treenoc | 15.6 | 52.6 | 55.1 | 55.2 | 53.8 |
| ctl (2 x cap 3) | 62.1 lavax | 40.1 treenoc | 22.0 | 62.1 | 61.2 | 61.3 | 52.5 |
| a13 (1 x cap 3) | 59.0 ouroth | 41.2 treenoc | 17.8 | 57.3 | 59.0 | 56.2 | 52.7 |

Largest per-hero deltas (pp, mean; per-set in brackets):
- ctl vs off (the known drift): lavax +9.5 [+11.4, +7.6], ouroth +6.2, sindarosa +6.1, curomo -3.9, pax -3.5, abyssor -3.0.
- **a13 vs off: lavax +4.7 [+3.3, +6.2], ouroth +3.9, ishimi +3.2, abyssor -3.1, hyalia +2.3, curomo -2.2. Nobody reaches 5 pp (max 4.7).**
- a13 vs ctl: sindarosa -5.1 [-1.6, -8.7], lavax -4.8 [-8.1, -1.4], pax +2.6, ouroth -2.3. Sindarosa only crosses 5 pp in one set (seed-set noise is about 3 pp, estimate); this is mostly the control's own drift being removed.

## Findings

- a13 removes about half of the burning drift in 1v1: lavax +9.5 to +4.7, ouroth +6.2 to +3.9, sindarosa +6.1 to +1.0; spread 22.0 (ctl) to 17.8 (off 15.6). Flag-off spread is itself wide in 1v1 (15.6), so a13 sits within 2.2 pp of it.
- Lavax at +4.7 (set 2: +6.2) is the closest to the limit and above the 3 pp noise level; treat it as borderline, not clean.
- Glimmaw stays near 52.7 in 1v1 in all arms (no burning effect), so the 2v2 target is not in conflict.

## Verdict

**GO by the 5 pp rule against flag-off (the reference used for the other riders): max shift 4.7 pp (lavax), nobody at 5 pp.** Against the flag-on control it would read NO-GO on sindarosa (-5.1), but that control is the drift being fixed, so the reading vs off is the meaningful one (estimate). Together with the 2v2 note (glimmaw +5.6 vs off, NO-GO there), the full verdict for a13 stays mixed: 1v1 GO (lavax borderline), 2v2 NO-GO by the strict rule. Flipping the flag or changing OT_SPECS needs an owner SIM_VERSION decision; flag stays dark.

## Follow-ups

- Optional: a 24-seed rerun of lavax 1v1 for a13 to separate +4.7 from noise; a Normal-AI `balance:compare` of a13 (not run).
