---
status: done
added: 2026-11-28
sim: yes
blocked-by: none
priority: medium
---

# Hard-AI spread: Hard (ai-level 5) win rates are wide for nearly all heroes

Groups the Hard-AI findings from five re-measures (all measurement only, Arcade, roster full, scripted vs scripted; numbers copied from the sources, none invented).

| Hero | Mode | Difficulty | Win rate % | Seeds |
|---|---|---|---|---|
| abyssor | 2v2 | Hard | 25.5 (report) | 41, 8 seeds |
| abyssor | 2v2 | Hard | 29.9 (rank 21; field top kindrel 80.7, bottom lavax 28.3; hero sd 16.9 pp) | 141, 16 seeds |
| kindrel | 1v1 | Hard | 52.7 (report) / 50.3 (rank 12) / 51.1 pooled | 41 (8) / 1001 (16) |
| kindrel | 2v2 | Hard | 77.2 (report) / 80.7 (rank 2) / 79.5 pooled | 41 (8) / 1001 (16) |
| ishimi | 1v1 | Hard | 32.1 (report) / 38.0 (rank 16) | 41 (8) / 1001 (16) |
| ishimi | 2v2 | Hard | 62.5 (report) / 60.1 (rank 7) | 41 (8) / 1001 (16) |
| echo | 1v1 | Hard | 77.7 / 79.1 / 78.4 pooled | 201 / 301, 16 each |
| echo | 2v2 | Hard | 51.1 / 51.6 / 51.4 pooled | 201 / 301, 16 each |
| pax | 1v1 | Hard | 85.1 / 84.5 / 84.8 pooled | 201 / 301, 16 each |
| pax | 2v2 | Hard | 57.1 / 52.4 / 54.8 pooled | 201 / 301, 16 each |

Kindrel's own table gives a field range of 27.7 to 82.1 on 2v2 Hard. Standard errors are about 1.8 to 2.6 pp per cell.

## Conclusion

- The Normal-difficulty outliers (abyssor 63.0, kindrel 59.8, ishimi 40.8, echo and pax 2v2) were noise: they regressed toward 50 on a second seed set.
- Hard-AI spread is wide for nearly all heroes (about 28 to 82 on 2v2). Hard cells also swing by hero between seed sets (ishimi note). It is a property of the Hard tuning surface, not of single heroes, so no per-hero retune was made.
- Strongest signal: 1v1 Hard echo 78.4 and pax 84.8, against 51.0 and 49.1 at 1v1 Normal. Likely the level-5 AI uses these kits far better than the kits it faces; unconfirmed.

## Proposal

1. [x] (done 2026-12-10, see Measured 2026-12-10 all-24 below) S: measure 1v1 and 2v2 Hard for all 24 heroes on two seed sets (16 seeds each, `tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size {1,2} --ai-level 5`), report spread (sd, min, max) and which heroes the AI over- or under-plays. No sim change.
2. [x] (done 2026-12-21, slice C, see [hard-ai-spread-slice-c-1221](../done/hard-ai-spread-slice-c-1221.md), merge 3c1e4a559, SIM_VERSION 172) M: AI pass on level 5 (hero-specific ability use, not hero stats), bump SIM_VERSION, re-record goldens and baselines with a stated reason, re-measure. Owner-gated where it touches released heroes.

Size: S then M. Blocked until the nightly has pushed and the SIM_VERSION work is settled.

## Sources

- [balance-24-report-abyssor](../done/balance-24-report-abyssor.md)
- [balance-24-report-kindrel](../done/balance-24-report-kindrel.md)
- [balance-24-report-ishimi](../done/balance-24-report-ishimi.md)
- [balance-2v2-echo-pax-r37](../done/balance-2v2-echo-pax-r37.md)
- [balance-1v1-hard-echo-pax-high](../done/balance-1v1-hard-echo-pax-high.md)

## Remaining

Done: [hard-ai-ease-flag-slice](../done/hard-ai-ease-flag-slice.md) added the dark `ARCADE_AI_HARD_EASE_ON` flag (reflex 600, floor 250, estimates). Remaining: measure with the flag on, tune the row, owner decision to turn it on (SIM bump and re-record then).

Measured 2026-12-10 ([hard-ai-ease-measure-slice](../done/hard-ai-ease-measure-slice.md)): `ARCADE_AI_HARD_EASE_ON` has NO effect worth shipping. Arcade 1v1, full roster (24), `--ai-level 4` (levels 4 and 5 are the same Hard row), 16 seeds x seed sets 1001 and 2001 (4416 matches per run, per-hero win rate averaged over both sets; measurement). Flag OFF: sd 23.69 pp, min 12.8 (quarrak), max 86.2 (echo), echo 86.2, pax 84.4, ishimi 39.0. Flag ON: sd 22.99 pp, min 11.5 (quarrak), max 85.0 (echo), echo 85.0, pax 84.5, ishimi 38.2. sd change 0.70 pp, standard error of the difference about 4.9 pp (sd of 24 heroes, SE = sd/sqrt(2(n-1)) each; estimate), z 0.14. Normal (level 3) reference: sd 3.94, range 42.4 to 57.2. Almost every hero sits outside its Normal band in both runs. Verdict NO-GO: the spread did not shrink by more than 2 SE. The ease row (reflex 600, floor 250) is too small a lever; the spread needs the hero-specific AI pass (Proposal step 2). Flag stays off.

## Step 1 measured 2026-12-10 (all 24 heroes, 1v1 and 2v2)

Measurement ([hard-ai-spread-measure-slice](../done/hard-ai-spread-measure-slice.md)). No sim change. Command per cell: `corepack pnpm exec tsx tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size {1,2} --ai-level 5 --seeds 16 --seed {1001,2001}` (4416 matches each, rc 0). Win rate is the tournament `ranking[].winRate` in percent.

Spread (sd over 24 heroes, pp):

- 1v1: seed 1001 sd 24.82 (min 12.5 quarrak, max 87.2 echo); seed 2001 sd 23.99 (min 12.0 quarrak, max 85.1 echo); average sd 24.39, range 12.3 to 86.2.
- 2v2: seed 1001 sd 17.96 (min 26.4 glimmaw, max 80.2 kindrel); seed 2001 sd 17.54 (min 28.5 lavax, max 81.5 curomo); average sd 17.71, range 28.1 (lavax) to 80.4 (curomo).

Over-played (above 65 on both sets) / under-played (below 35 on both sets) by the level-5 AI:

- 1v1 over: echo, pax, curomo, brazgor, wispera, treenoc, ouroth. Under: lavax, umbrel, sindarosa, cyclonius, rokcore, zephra, hyalia, quarrak. (abyssor 65.5 avg and nykra 64.0 sit just under the line.)
- 2v2 over: curomo, kindrel, treenoc, vortigal. Under: nykra, abyssor, hyalia, sindarosa, fiara, glimmaw, lavax.

Conclusions: the spread is wide in both modes and reproduces across seed sets (per-hero difference between sets mostly under 5 pp), so it is not noise. 1v1 is much wider than 2v2 (sd 24.4 vs 17.7) and agrees with the earlier ease-measure run (sd 23.69). Only echo, pax, curomo, treenoc and (partly) brazgor/wispera are strong in both modes; hero ordering differs a lot between modes (vortigal 55.7 in 1v1, 71.0 in 2v2; fiara 41.1 vs 28.4), so a single hero stat retune would not fix it. Step 2 (hero-specific AI pass on level 5, SIM-bumping) stays open.

Per-hero tables:

## 1v1
1001: sd 24.82 min 12.5 (quarrak) max 87.2 (echo)
2001: sd 23.99 min 12.0 (quarrak) max 85.1 (echo)
avg: sd 24.39 min 12.3 (quarrak) max 86.2 (echo)
| hero | 1001 | 2001 | avg |
|---|---|---|---|
| echo over | 87.2 | 85.1 | 86.2 |
| pax over | 84.8 | 81.8 | 83.3 |
| curomo over | 82.9 | 82.6 | 82.8 |
| brazgor over | 78.8 | 78.5 | 78.7 |
| wispera over | 77.2 | 78.3 | 77.8 |
| treenoc over | 76.9 | 73.4 | 75.2 |
| ouroth over | 74.5 | 71.7 | 73.1 |
| abyssor | 64.7 | 66.3 | 65.5 |
| nykra | 64.7 | 63.3 | 64.0 |
| durrok | 63.9 | 63.6 | 63.8 |
| vortigal | 54.9 | 56.5 | 55.7 |
| kindrel | 53.8 | 54.9 | 54.4 |
| fiara | 39.4 | 42.9 | 41.1 |
| morblass | 41.6 | 40.5 | 41.0 |
| ishimi | 38.3 | 40.8 | 39.5 |
| glimmaw | 38.0 | 37.2 | 37.6 |
| lavax under | 34.5 | 33.2 | 33.9 |
| umbrel under | 28.5 | 29.6 | 29.0 |
| sindarosa under | 24.7 | 24.5 | 24.6 |
| cyclonius under | 22.3 | 22.6 | 22.5 |
| rokcore under | 19.8 | 24.5 | 22.1 |
| zephra under | 19.8 | 19.0 | 19.4 |
| hyalia under | 16.3 | 17.4 | 16.9 |
| quarrak under | 12.5 | 12.0 | 12.3 |
## 2v2
1001: sd 17.96 min 26.4 (glimmaw) max 80.2 (kindrel)
2001: sd 17.54 min 28.5 (lavax) max 81.5 (curomo)
avg: sd 17.71 min 28.1 (lavax) max 80.4 (curomo)
| hero | 1001 | 2001 | avg |
|---|---|---|---|
| curomo over | 79.3 | 81.5 | 80.4 |
| kindrel over | 80.2 | 78.0 | 79.1 |
| treenoc over | 72.6 | 70.9 | 71.8 |
| vortigal over | 70.9 | 71.2 | 71.0 |
| brazgor | 69.0 | 64.9 | 67.0 |
| ishimi | 62.0 | 66.3 | 64.2 |
| echo | 62.2 | 64.4 | 63.3 |
| wispera | 63.6 | 62.2 | 62.9 |
| quarrak | 62.2 | 61.4 | 61.8 |
| umbrel | 62.0 | 59.0 | 60.5 |
| zephra | 57.6 | 53.3 | 55.5 |
| pax | 54.1 | 54.1 | 54.1 |
| ouroth | 40.2 | 45.7 | 43.0 |
| durrok | 39.7 | 41.3 | 40.5 |
| rokcore | 38.3 | 41.8 | 40.0 |
| morblass | 40.5 | 38.9 | 39.7 |
| cyclonius | 38.0 | 36.4 | 37.2 |
| nykra under | 32.6 | 33.2 | 32.9 |
| abyssor under | 30.7 | 30.2 | 30.4 |
| hyalia under | 31.3 | 28.8 | 30.0 |
| sindarosa under | 31.0 | 29.1 | 30.0 |
| fiara under | 28.0 | 28.8 | 28.4 |
| glimmaw under | 26.4 | 30.2 | 28.3 |
| lavax under | 27.7 | 28.5 | 28.1 |

## No-sidestep measured 2026-12-10

Measured ([hard-ai-no-sidestep-dark](../done/hard-ai-no-sidestep-dark.md)): dark flag `ARCADE_AI_HARD_NO_SIDESTEP_ON` (Hard dodge dashes toward the foe instead of `sidestepBit`). Same command as step 1 (1v1, `--ai-level 5`, 16 seeds, seed sets 1001 and 2001, 4416 matches each, rc 0). Flag OFF (step 1 numbers, same command and tree behaviour): 1001 sd 24.82 min 12.5 max 87.2; 2001 sd 23.99 min 12.0 max 85.1; avg sd 24.39 min 12.3 (quarrak) max 86.2 (echo). Flag ON: 1001 sd 24.93 min 10.6 max 85.3; 2001 sd 24.39 min 11.1 max 84.8; avg sd 24.64 min 10.85 (quarrak) max 85.05 (echo). sd change +0.25 pp (wider), SE of the difference about 5 pp (estimate, as in the ease slice). Verdict NO-GO (spread did not shrink by more than 2 SE). Parked behind the flag, no retune.

2026-12-10 (coordinator): [hard-ai-usage-l5-vs-l3](../done/hard-ai-usage-l5-vs-l3.md) shows cast rate is not the gap (casts/min L5 vs L3: under-played heroes 49.0 vs 58.3, over-played 13.4 vs 20.3); the likely lever is value per cast (hypothesis). [hard-ai-no-sidestep-dark](../done/hard-ai-no-sidestep-dark.md) was NO-GO (sd 24.39 to 24.64), flag parked.

2026-12-10 (builder): [hard-ai-damage-per-cast-column](../done/hard-ai-damage-per-cast-column.md) adds `damagePerCast` to `tools/sim/ability-usage.ts` rows, table and JSON, plus `compareLevels(a, b)` for the L5 vs L3 delta. The measurement itself is a follow-up. Parent stays open.

## Progress 2026-12-10 (hard-ai-damage-per-cast-measure)

[hard-ai-damage-per-cast-measure](../done/hard-ai-damage-per-cast-measure.md): L5 minus L3 damagePerCast (estimates, 4 seeds, full roster). Under-played heroes lose 5.1 damage per cast on average (11 damage slots; ishimi circus-of-slime -24.5, hyalia bell-pulse -15.5, quarrak hurl-rock -10.7), over-played heroes gain 0.4 (9 slots). So yes, value per cast tracks the spread: Hard casts more but the weak ranged and projectile kits land less per cast, while strong melee and control kits are unchanged. Correlation only; next step is to split by range and hit rate (aim or spacing at L5), then a dark-flag test. Parent stays open.

## Progress 2026-12-10 (hard-ai-damage-split-by-range)

[hard-ai-damage-split-by-range](../done/hard-ai-damage-split-by-range.md): L5 vs L3, 8 seeds, full roster (estimates). The damagePerCast drop (mean -3.63 over 39 damage slots) is hit rate (-3.93); damage per hit is flat (+0.30) and cast distance rises only about 25 units. Weak ranged kits go from about 0.5 to about 0.2 hits per cast. Likely target-side dodging when both fighters are Hard (hypothesis). Next step: add an asymmetric level option to `tools/sim/ability-usage.ts` (per-team AI level) and run Hard shooter vs L3 target and the reverse; if the drop follows the target level, try a dark flag that stops Hard from dashing when a projectile is not yet in flight, else none. Parent stays open.

## Progress 2026-12-10 (hard-ai-asymmetric-level-measure)

[hard-ai-asymmetric-level-measure](../done/hard-ai-asymmetric-level-measure.md): `ability-usage.ts` now has `--level-a/--level-b/--track`. 8 seeds, full roster, shooter hit/cast over 39 damage slots (estimates): L3 v L3 0.935, Hard v Hard 0.714, Hard shooter v L3 target 0.938, L3 shooter v Hard target 0.707. The drop follows the TARGET's level, not the shooter's: Hard shoots as well as L3, Hard targets dodge more. Next step: the dark-flag test that stops Hard from dashing when a projectile is not yet in flight (see [hard-ai-no-sidestep-dark](../done/hard-ai-no-sidestep-dark.md)), judged by the Hard-target hit rate. Parent stays open.

## Progress 2026-12-10 (hard-ai-target-avoidance-by-plan)

[hard-ai-target-avoidance-by-plan](../done/hard-ai-target-avoidance-by-plan.md): 8 seeds, full roster (estimates). Shot hit rate L3 target 50.6
## Progress 2026-12-10 (hard-ai-target-avoidance-by-plan)

[hard-ai-target-avoidance-by-plan](../done/hard-ai-target-avoidance-by-plan.md): 8 seeds, full roster (estimates). Shot hit rate L3 target 50.6%, Hard target 18.8%; guard-reacted shots are alike (12-13% hit), move-only shots drop 68.6% to 33.1% and far fewer shots threaten a Hard target (152931 vs 204826), dash is rare. Hard targets win by movement, not dash or guard. Parent stays open.

## Progress 2026-12-12 (hard-spread-report-tool)

[hard-spread-report-tool](../done/hard-spread-report-tool.md): `tsx tools/sim/hard-spread.ts [--title T] a.json b.json` reads saved `sim:match --tournament --json` outputs (one per seed set) and prints sd/min/max per set and averaged, the per-hero table and the over (above 65 on every set) / under (below 35) lists in the format of the tables above, so they can be reproduced after the step 2 AI pass. sd is the population sd over heroes. Parent stays open.

- 2026-12-17: blocked-by cleared (owner removed the NOT PUSHED sim hold, 29aef5aaf); stale-night-hold-blockers-1217.

## Slice A outcome (2026-12-20, dark switch built)

Added `ARCADE_AI_HARD_MOVE_OFF = 0` (arcade-ai-knobs.ts), a bitmask of Hard-only movement pieces: `HARD_MOVE_FOOTSIES` 1, `HARD_MOVE_WALL_HOLD_STEP` 2, `HARD_MOVE_STEP_APART` 4, `HARD_MOVE_BACK_OFF` 8 (the swept rock slide is not a bit). `ArcadeTactics` takes it as a last optional constructor argument (`hardMoveOff`), threaded into `footsies` and `wallHoldStep` in the `zoned` chain, and into the stepApart and ranged back-off branches of `decide`. One unit test per bit in `arcade-hard-move-off.test.ts`. No gameplay change at 0; no SIM_VERSION, golden or baseline change. Note for slice B: the `zone` rule (not a bit) also backs a ranged hero off, so measure back-off with tag-team or zone interplay in mind. Slice B (measure with bits set, needs the sim slot) is the coordinator's.

## Measurement 2026-12-21 (slice B, coordinator-run)

Arcade, full roster, AI level 5 (Hard), `sim:match --tournament`, 8 seeds per stream (run-match hashes `base:index`, so streams are independent). Candidates edit `arcade-ai-knobs.ts` locally only (script `.scratch/hard-batch.sh` in the measuring worktree; nothing committed in src/core). sd is the standard deviation of per-hero win rate in percentage points; mvr is the melee-vs-ranged win rate.

| Cand | Change | 1v1 pooled 1001+1009 (4416 matches) sd / outside 25-75 / mvr | 1v1 seed 2001 sd / outside / mvr | 2v2 seed 1001 sd / outside / mvr |
| --- | --- | --- | --- | --- |
| A0 | current Hard | 24.34 / 13 / 0.918 | 23.58 / 11 / 0.906 | 17.20 / 2 / 0.652 |
| A1 | ease on, row `[10,9,1100,1100,1100,6,50,30]` | 13.08 / 3 / 0.485 | 13.48 / 2 / 0.468 | 11.34 / 0 / 0.429 |
| A2 | ease on, row `[10,9,800,900,900,6,50,30]`, fatigue floor 500 | 12.36 / 2 / 0.451 | 12.46 / 2 / 0.449 | 12.10 / 0 / 0.445 |
| A3 | A2 plus move-off 1 (footsies) | 13.31 / 2 / 0.433 | - | - |
| A4 | move-off 15 only | 24.02 / 12 / 0.924 | - | - |

No stalemates or timeouts in any run. Move-off bits alone (A4) do nothing; the eased knob row is the lever.

Decision (coordinator, balance delegated by the owner): ship A2 in slice C. It misses the strict go bars (1v1 sd 12, 2v2 sd 10) by about 0.5 and 2 points, but halves the 1v1 spread on three independent streams and moves melee-vs-ranged from 0.91 into the 0.35-0.65 band. Remaining outliers are per-hero (vortigal and durrok at 18-21 percent in 1v1), not AI knobs: a follow-up, not part of slice C.

Slice C (one sim builder, risk row): set the A2 values (`ARCADE_AI_HARD_EASE_ON = true`, `ARCADE_AI_HARD_EASED_KNOBS = [10, 9, 800, 900, 900, 6, 50, 30]`, `ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM = 500`), SIM_VERSION bump, `golden:record` with the reason, `balance:record --ruleset arcade --roster full --ai-level hard`, a pin test on the A2 row, and update `arcade-ai-ease-audit-1218an.test.ts`; `check:builder --pc-only` before queueing.

## Outcome (2026-12-22, closed)

Step 2 shipped as slice C (Hard ease row A2 live, SIM_VERSION 172). Re-measured on main at SIM 172 with the step 1 command (`sim:match --tournament --json --ruleset arcade --roster full --team-size {1,2} --ai-level 5 --seeds 16 --seed {1001,2001}`, reported with `tools/sim/hard-spread.ts`; measurement, no sim change in this pass). sd over 24 heroes, pp:

| Mode | Before (step 1, SIM 171) sd / min / max | After (SIM 172) sd / min / max | Heroes outside 25-75 (avg of two sets) |
|---|---|---|---|
| 1v1 | 24.39 / 12.3 quarrak / 86.2 echo | 12.26 / 20.6 durrok / 72.1 echo (sets 12.63, 12.16) | durrok 20.6, vortigal 22.8 |
| 2v2 | 17.71 / 28.1 lavax / 80.4 curomo | 10.97 / 30.3 treenoc / 69.3 umbrel (sets 11.67, 10.47) | none |

Both sd values dropped by about half. 2v2 sd is under 15. Remaining outliers are per-hero (1v1 durrok and vortigal, nykra 26.9 just inside), not the AI knobs: follow-up [hard-ai-1v1-outliers-durrok-vortigal](../brainstorm/hard-ai-1v1-outliers-durrok-vortigal.md).
