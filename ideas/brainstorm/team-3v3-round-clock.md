---
status: idea
added: 2026-11-29
---
# 3v3 rounds hit the clock 1.1 times a match

Split from [team-mode-3v3-spread](../done/team-mode-3v3-spread.md). In 3v3 Arcade rounds reach the round clock about 1.1 times per match (0.08 in 2v2). Options: a longer 3v3 round clock, or a smaller bench heal. docs/BALANCE.md (v77) measured x1.3 life giving a 100.8 s median with 28.7% time-overs, so life scaling is not the lever.

SIM change (src/core rules, SIM_VERSION bump, golden and baseline re-record with a stated reason); Opus plan, one SIM bundle at a time. Measure first with `fun:noise --team-size 3` and time-over counts, aiLevel 3, 16 seeds.
