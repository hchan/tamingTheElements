---
status: in-progress
added: 2026-11-27
---

# Run Away: short invulnerable start

From QA r110 #3 (see [qa-r110-findings](../done/qa-r110-findings.md) and the r108 wall-stop in [qa-r108-findings](../done/qa-r108-findings.md)).

Shipped: a Run Away stops on an axis with less than `RUN_EDGE_PX` of room to the wall (`src/core/data/arcade.ts`, `src/core/sim/systems/arcade/run-move.ts`).

Still open: no invulnerable start, so a ranged hero that presses Run in the opening can still take a hit while it turns. Consider a few ticks of invulnerability at the start of a Run Away (SF back-dash style). Design call first; a sim change needs an Opus plan, a SIM_VERSION bump and a stated golden re-record reason.
