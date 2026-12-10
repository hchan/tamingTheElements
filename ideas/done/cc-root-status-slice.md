---
status: done
priority: low
added: 2026-12-08
---

# CC root status slice

Added `CcKind.rooted` behind `withCrowdControl`, applied by no hero (tests call `applyCc`). Reused: Snag's `rootUntil` lock (`isRooted` in systems/arcade/snag.ts), its expiry (`expireRoots`) and Cleanse (`freeRoot`). Counter: ccWard bucket `CcBucket.root` (second root halved, third immune). Length `CC_ROOT_TICKS` 40. No SIM_VERSION bump, goldens and balance unmoved (balance:compare +0.0pp). Tests: src/core/sim/systems/arcade/cc-root.test.ts. Parent: [cc-new-abilities-sim](../brainstorm/cc-new-abilities-sim.md).
