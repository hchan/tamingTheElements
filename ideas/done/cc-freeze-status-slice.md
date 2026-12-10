---
status: done
priority: low
added: 2026-12-08
---

# CC freeze status slice

Added `CcKind.frozen` (7) behind `withCrowdControl`, applied by no hero (tests call `applyCc`). New status `StatusId.frozen` 24 (HUD word FROZEN, hostile chip), length `CC_FREEZE_TICKS` 30, own ward bucket `CcBucket.freeze` (second freeze halved, third immune), busy while already frozen, cleansable by `cleanseCc`, expiry in `ccSystem`. A hard CC through `heldKind`/`ccHeld`: no walk, Dash or attack. The next landed hit with base damage above 0 breaks it (`ccEnded` reason shattered) and `ccOnHit` returns `CC_FREEZE_BREAK_PM` 1500 per mille (integer, no RNG). Reuses ccStarted/ccResisted/ccEnded. No SIM_VERSION bump (dark), goldens and baselines not re-recorded. Tests: src/core/sim/systems/arcade/cc-freeze.test.ts (mutation: removing the bonus fails the break test). Parent: [cc-new-abilities-sim](../brainstorm/cc-new-abilities-sim.md).
