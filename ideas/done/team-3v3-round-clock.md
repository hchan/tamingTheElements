---
status: done
added: 2026-11-29
---
# 3v3 rounds hit the clock 0.06 to 0.09 times a match (premise corrected)

Split from [team-mode-3v3-spread](../done/team-mode-3v3-spread.md). In 3v3 Arcade rounds were thought to reach the round clock about 1.1 times per match (0.08 in 2v2); the measurement below shows 0.06 to 0.09 per match on main, so the premise was wrong. Options: a longer 3v3 round clock, or a smaller bench heal. docs/BALANCE.md (v77) measured x1.3 life giving a 100.8 s median with 28.7% time-overs, so life scaling is not the lever.

SIM change (src/core rules, SIM_VERSION bump, golden and baseline re-record with a stated reason); Opus plan, one SIM bundle at a time. Measure first with `fun:noise --team-size 3` and time-over counts, aiLevel 3, 16 seeds.

## MEASUREMENT (2026-11-30, main 1e853707f, current round clock, no code change)

Command: `TTE_CPU_SLOT_NO_CANCEL=1 corepack pnpm cpu:slot tsx .scratch/team-3v3-round-clock/timeovers.ts`, which calls `funReport({ ruleset: 'arcade', teamSize: 3, aiLevel: 3, seeds: 8, seed: 1 | 9, level: 1, all: true })` (2 blocks x 8 seeds = 16 seeds, 66 legacy pairings each, 1056 matches total). `pnpm fun:noise --team-size 3` itself cannot run: `tightGates(3)` throws "no fun-gate bands for team size 3" in tools/ci/fun-gates.ts (after the sim loop), so there is no 3v3 band table; the scratch script drives the same `funReport` call.

| block | matches | rounds | time-over rate (per round) | time-overs (rate x rounds) | per match | round median / p90 |
|---|---|---|---|---|---|---|
| seed 1 | 528 | 1307 | 2.4% | about 31 | about 0.06 | 65.6 s / 94.3 s |
| seed 9 | 528 | 1320 | 3.6% | about 48 | about 0.09 | 67.7 s / 98.0 s |

Findings:
- Only the current clock is measurable: the other options (longer 3v3 clock, smaller bench heal) are SIM changes and were not applied, so there are no per-option counts yet.
- The measured 3v3 time-over rate at aiLevel 3 is about 0.06 to 0.09 per match (2.4 to 3.6% of rounds), not the 1.1 per match quoted above; that figure is not reproduced on main (it may come from another AI level, roster, or an older build). Re-check the premise before spending a SIM bundle on this; the p90 round length (about 94 to 98 s) leaves headroom under the clock.
- Done (team-3v3-round-clock): 3v3 bands added (tools/ci/fun-gates.json, read by fun-gates.ts) so `fun:noise --team-size 3` runs; only round median and time-over are measured, the rest are provisional copies of 2v2.
