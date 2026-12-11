---
status: done
priority: low
added: 2026-12-10
---
# Terrain fire burn, built dark (slice C fire half of archon-terrain-rules)

Added TERRAIN_FIRE_BURN_ENABLED = false in src/core/sim/arcade-numbers.ts; `fireBurns` in systems/arcade/terrain.ts and a call in
`terrainTick` (terrain-layout.ts) apply the existing burning over-time status (applyOt, source = the burned hero) to a non-fire hero
on a fire patch in the fight, only while not already burning. Test: terrain-fire-burn-dark.test.ts. Flipping the flag later needs a
SIM_VERSION bump and golden/baseline re-record. The air-divert half stays open.
