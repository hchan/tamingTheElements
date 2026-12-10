---
status: done
priority: low
added: 2026-12-08
---

# CC gust status slice

Added `CcKind.gusted` (8) behind `withCrowdControl`, applied by no hero (tests call `applyCc`). A one-shot push, not a state: no status slot, never busy, no damage. The victim is displaced `CC_GUST_PUSH_PX` 120 px (halved at DR level 1) along the Dir8 away from the attacker (centre delta; back of its facing when they coincide), clamped to the arena. Length constant `CC_GUST_TICKS` 10 sets the ward span; own ward bucket `CcBucket.gust` (second gust halved, third immune). Reuses ccStarted/ccResisted; no ccEnded (no state) and no status chip (no status). No SIM_VERSION bump (dark), goldens and baselines not re-recorded. Tests: src/core/sim/systems/arcade/cc-gust.test.ts (mutation: dropping the half push at level 1 fails the ward test). Parent: [cc-new-abilities-sim](../brainstorm/cc-new-abilities-sim.md).
