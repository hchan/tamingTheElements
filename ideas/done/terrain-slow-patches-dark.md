---
status: done
priority: low
added: 2026-12-10
---
# Terrain slow patches, built dark (slice B of archon-terrain-rules)

Added TERRAIN_SLOW_ENABLED = false and TERRAIN_SLOW_PM = 700 (estimate) in src/core/sim/arcade-numbers.ts; terrainSpeedPm in
src/core/sim/systems/arcade/terrain.ts slows other-element heroes on water/air patches when on. Test: terrain-slow-dark.test.ts.
Flipping the flag later needs SIM_VERSION bump and golden/baseline re-record.
