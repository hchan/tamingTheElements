---
status: done
priority: low
added: 2026-12-08
---

# Terrain air divert, dark slice

Open half of [archon-terrain-rules](../in-progress/archon-terrain-rules.md) slice C: `TERRAIN_AIR_DIVERT_ENABLED = false`, `AIR_DIVERT_STEP` and `shotDiverted` in `src/core/sim/systems/arcade/terrain.ts`, called in `projectile.ts` next to `shotBlocked`. Dark: no event, no SIM_VERSION bump, goldens unchanged. Test: `terrain-air-divert-dark.test.ts`.
