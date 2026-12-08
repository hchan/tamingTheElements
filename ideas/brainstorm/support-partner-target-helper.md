---
status: idea
added: 2026-11-28
priority: medium
---

# Support slice A: partner-target helper (sim, small)

Add `partnerId(world, team)` (living bench partner or -1) beside the swap pairing, plus a per-team support cooldown pool field and a refused-with-refund path for 1v1. No ability yet. Files: `src/core/sim/systems/swap.ts` or a new arcade helper, `state.ts` (new field, SIM_VERSION bump). Sim: yes, takes the single sim claim; goldens change only if the state layout does (record with reason). Unlocks slices B-D.

Parent: [backline-support-abilities](../done/backline-support-abilities.md) (design and findings there).
