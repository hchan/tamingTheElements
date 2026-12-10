---
status: done
priority: low
added: 2026-12-08
---

# CC blind status slice

Added `CcKind.blinded` (6) behind `withCrowdControl`, applied by no hero (tests call `applyCc`). New status `StatusId.blinded` 23 (HUD word BLIND, hostile chip), length `CC_BLIND_TICKS` 60, own ward bucket `CcBucket.blind` (second blind halved, third immune), busy while already blinded, cleansable by both Cleanse buttons, expiry in `ccSystem`. Effect: a single aimed shot (projectile.ts `fire`) is turned `CC_BLIND_DIR_OFFSET` (1) Dir8 steps via `blindDir`, an integer rule with no RNG; omni fans and supers are untouched. Reuses ccStarted/ccResisted/ccEnded. No SIM_VERSION bump (dark; unreachable with the flag off), goldens and baselines not re-recorded. Tests: src/core/sim/systems/arcade/cc-blind.test.ts (mutation: removing the offset fails two tests). Parent: [cc-new-abilities-sim](../brainstorm/cc-new-abilities-sim.md).
