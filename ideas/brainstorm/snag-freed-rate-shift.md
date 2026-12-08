---
status: idea
added: 2026-11-28
priority: medium
---
# Snag roots end "freed" 65% of the time at SIM_VERSION 122 (was 0.9% at v36)

`tools/sim/snag-trap-teams.mts snag 8` counts snag event reason 2 (freed) on 1562 of 2389 roots, reason 3 (expired) on 724. At v36 the split was
8735 expired vs 79 freed. Find what changed: Opus planner reads the Snag resolve path in src/core, decides whether the free reason now covers more than
fire, and whether the effective root time fell well below 60 ticks (Snag's value as a combo starter). Sim-needing, so plan before building.

Source: [snag-trap-and-team-modes-findings.md](../done/snag-trap-and-team-modes-findings.md).
