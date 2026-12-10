---
status: done
added: 2026-11-28
priority: medium
---

# Support slice A: partner-target helper (sim, small)

Add `partnerId(world, team)` (living bench partner or -1) beside the swap pairing, plus a per-team support cooldown pool field and a refused-with-refund path for 1v1. No ability yet. Files: `src/core/sim/systems/swap.ts` or a new arcade helper, `state.ts` (new field, SIM_VERSION bump). Sim: yes, takes the single sim claim; goldens change only if the state layout does (record with reason). Unlocks slices B-D.

Parent: [backline-support-abilities](../done/backline-support-abilities.md) (design and findings there).

## Closed (ideas-closeout-stale-twins, 2026-12-09)

The whole scope above is slice A and no ability. Evidence: [support-partner-target-helper-slice-a](support-partner-target-helper-slice-a.md) (SIM_VERSION 135); `partnerId` in `src/core/sim/systems/swap.ts`, `startSupport` with the refused-and-refunded 1v1 path and `ArcadeT.supportReadyAt` in `src/core/sim/systems/arcade/support.ts`, tested in `support.test.ts` (partnerId is the living bench partner, -1 in 1v1). Slices B-D that this unlocked are consumers (`bench-heal.ts`, `cleanse.ts` call `partnerId`).

## Remaining

None.
