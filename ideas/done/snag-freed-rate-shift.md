---
status: done
added: 2026-11-28
priority: medium
---
# Snag roots end "freed" 65% of the time at SIM_VERSION 122 (was 0.9% at v36)

`tools/sim/snag-trap-teams.mts snag 8` counts snag event reason 2 (freed) on 1562 of 2389 roots, reason 3 (expired) on 724. At v36 the split was
8735 expired vs 79 freed. Find what changed: Opus planner reads the Snag resolve path in src/core, decides whether the free reason now covers more than
fire, and whether the effective root time fell well below 60 ticks (Snag's value as a combo starter). Sim-needing, so plan before building.

Source: [snag-trap-and-team-modes-findings.md](../done/snag-trap-and-team-modes-findings.md).

## Closed 2026-12-09 (working as designed; no release change)

Opus plan: the 8735 expired vs 79 freed split was measured at SIM_VERSION 36. Since then two deliberate changes end a root early and count as "freed": water's elemental Cleanse (SIM 39) and the common Cleanse for all heroes (SIM 47). FUN-DESIGN says Cleanse is the way out of a root and the Normal/Hard AI presses it whenever rooted. Code reading (not measured): a cleansed root ends about 13 ticks after the rope's 12-tick stun, unstunned roots run 60; this matches the SIM 124 "stun is overpowered" direction, and the side that landed a Snag still won 57.5% at v122. Not a bug.
Post-release leftovers if wanted: docs/FUN-DESIGN.md 2.20 still says the Snag stun is 20 ticks (12 since SIM 117) and omits Cleanse; tools/sim/snag-trap-teams.mts lumps every early end as "freed by fire" (add a freedBy split). Reopen by moving back to ideas/brainstorm/.
