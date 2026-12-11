---
status: done
added: 2026-12-11
priority: low
sim: yes
size: S
---

# Burning retune: milder arm aimed at glimmaw 52 to 55 (measured, no sim change)

Source: burning-cap2-flagon-measure and [hot-dot-stackcap1-measure](hot-dot-stackcap1-measure.md). Feeds [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Measurement only: flag stays dark, no SIM_VERSION bump, no golden or baseline change, no source change (the temporary `TTE_MEASURE_OT` hook in `tools/sim/run-match-sim.ts` was reverted).

## Method

Tree: main at c554fd416. Arcade, 2v2, full roster (24 heroes), 16 seeds, seed sets 1 and 2 (two processes in parallel per arm), scripted agents, 4416 matches per set, all five runs in the same session through cpu-slot. Command per set: `tsx .scratch/run.ts --tournament --ruleset arcade --team-size 2 --seeds 16 --seed {1|2} --roster full --json`; `.scratch/run.ts` sets `OT_SPECS[0].amount` / `.maxStacks` from `TTE_AMT` / `TTE_CAP` then calls `main()`; the hook `TTE_MEASURE_OT=1` adds `withOverTime: true`. Arms: **off** (flag off), **ctl** (flag on, burning as in the tree: amount 2, cap 3), **a13** (amount 1, cap 3), **b21** (amount 2, cap 1), **c12** (amount 1, cap 2). Win rate (%), mean of the two sets.

## Results

| arm | glimmaw | max (hero) | min (hero) | spread |
|---|---|---|---|---|
| off | 47.3 | 55.9 wispera | 43.5 sindarosa | 12.4 |
| ctl (2 x cap 3) | 58.9 | 58.9 glimmaw | 42.3 cyclonius | 16.6 |
| **a13 (1 x cap 3)** | **52.9** | 55.6 brazgor | 43.2 treenoc | 12.4 |
| b21 (2 x cap 1) | 48.7 | 54.8 wispera | 43.1 cyclonius | 11.7 |
| c12 (1 x cap 2) | 48.8 | 55.5 brazgor | 42.8 sindarosa | 12.7 |

Heroes moving 3 pp or more (5 pp or more in bold):
- a13 vs ctl: **glimmaw -6.0**, rokcore -3.7, lavax -3.4, wispera -3.0. a13 vs off: **glimmaw +5.6**, vortigal -3.8, umbrel -3.6, treenoc -3.6, rokcore +3.5, fiara +3.1, lavax +3.0 (zephra -2.5, echo -2.8).
- b21 vs ctl: **glimmaw -10.2**; vs off: glimmaw +1.4, umbrel -4.2, vortigal -4.1, quarrak -3.1 (none 5 pp).
- c12 vs ctl: **glimmaw -10.1**, lavax -3.8, rokcore -3.2, echo +3.1; vs off: glimmaw +1.5, umbrel -4.2, rokcore +4.0, hyalia +4.0.
- Seed-set noise is about 3 pp (estimate), so shifts under that are noise.

## Findings

- c12 reproduces the earlier cap 2 run (glimmaw 48.8, ctl 58.9 on that tree): the harness is consistent.
- On this tree the flag-off glimmaw is 47.3, not the 58.9 of the cap1 run's "off"; ctl here (58.9) equals that run's "off", not its 66.2 control. The trees differ, so compare within this table only (estimate: src/core moved between the runs; not investigated).
- 1 dmg per pulse with cap 3 (a13) lands glimmaw at 52.9, inside the 52 to 55 target, with spread 12.4 (ctl 16.6, off 12.4). Cap 1 and cap 2 at these amounts land at off level (48.7, 48.8): burning is almost neutralised for glimmaw there.
- No hero other than glimmaw reaches 5 pp in any arm vs ctl; vs off a13 also has only glimmaw (+5.6) at 5 pp.
- Not run: 1v1 of a13 (the optional run), Normal AI via balance:compare.

## Verdict

**a13 (burning 1 dmg per pulse, cap 3) hits the glimmaw target (52.9, spread back to the off level) but is NO-GO by the strict 5 pp rule**: glimmaw moves -6.0 vs the flag-on control and +5.6 vs flag-off. Reading (estimate): glimmaw's off baseline sits at 47.3 on this tree, so landing at 52 to 55 is itself over 5 pp above off; amount 1 cap 2 or amount 2 cap 1 sit at off (about +1.5) and would pass vs off but still shift -10 vs ctl. Which reference counts (ctl or off) is an owner decision; a flip needs an owner SIM_VERSION decision. Flag stays off.

## Follow-ups

- Optional: 1v1 and Normal-AI balance:compare of a13 and of a mix between a13 and c12 (for example amount 1 cap 3 with a shorter duration), if the owner picks ctl as the reference.
- Investigate why the cap1 run's ctl (66.2) differs from this session's ctl (58.9) on a nearby tree (estimate: tree drift; low value).
