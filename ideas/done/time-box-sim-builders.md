---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
---

# time-box-sim-builders

**Goal:** Time-box sim builders (src/core, goldens, baselines): a wall-clock limit after which the claim is flagged and reported.

**Why:** The single sim claim blocks every other sim brief; a slow builder holds it for hours.

**Acceptance:** The limit is a named constant imported by tests; coord:show flags a sim claim past the limit; exit 12 message shows the holder age.

Shipped: SIM_CLAIM_MAX_MS (2 h) in tools/ci/pool-check.ts; coord:show "abandoned claims" flags a sim claim past it (overtimeSimClaims); pool:check exit 12 now says holder, age and "over the limit". Test in tests/repo/coord-state.test.ts.
