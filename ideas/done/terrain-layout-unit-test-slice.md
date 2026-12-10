---
status: done
priority: low
added: 2026-12-08
---

# terrainRound / terrainTick direct unit test

Parent: ideas/brainstorm/e2e-coverage-and-browsers.md. Added `src/core/sim/systems/arcade/terrain-layout.test.ts` (9 tests): same seed gives the same
stage, patches and `terrainChanged` event; bounds (count, side sizes, margins, point symmetry); `terrainGen` counter and a pending swap at the round
boundary; `terrainTick` lands a swap exactly at its due tick, is deterministic, and heals a water hero only every `TERRAIN_WATER_EVERY` ticks.
Mutation proof: `>=` to `>` on the swap tick, a shifted mirror, and a broken heal cadence each fail the test. Test only: no SIM bump, goldens untouched.
