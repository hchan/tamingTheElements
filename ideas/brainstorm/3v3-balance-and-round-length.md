---
status: idea
added: 2026-11-15
priority: medium
---

# 3v3 balance and round length

3v3 now has a nightly fun gate: `teamSizes` key `3` in `tools/ci/fun-gates.json` (commits 2525ba289, b0a5e7d2e, round clock `team-3v3-round-clock`). Measured on main (see the file's `_comment`): round median 65.6 to 67.7 s, time-overs 2.4 to 3.6% of rounds (16 seeds); first hit median 1.74 to 1.82 s, combo median 1, p90 3, hits per minute 86.8 to 89.7, comeback 0.856, multi-hit share 0.185 to 0.186, worst race 0.216 to 0.261, best race 0.784 to 0.818, stalemate 0 (8 seeds, 2026-11-30). The bands sit with margin around those numbers.

The older SIM_VERSION 77 report (race win rates 0.114-0.750, median 65 s, 4.2% time-overs) is superseded by the numbers above.

Remaining (sim-only, needs the sim slot): retune the 3v3 life table (it shares `ARCADE_2V2_LIFE_PM`) and narrow the wide race spread (worst 0.216 to 0.261, best 0.784 to 0.818). Any retune needs a SIM_VERSION bump, `balance:compare`, `golden:record` with a stated reason, and re-measured fun-gate bands. Do not scale 3v3 life by 1.3: that gave a 100.8 s median and 28.7% time-overs.

- OPEN: 3v3 life table retune and race spread (sim yes).
