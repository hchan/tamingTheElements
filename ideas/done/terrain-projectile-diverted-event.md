---
status: done
priority: low
added: 2026-12-10
---

# Terrain projectileDiverted event

Slice C remaining half of [archon-terrain-rules](../in-progress/archon-terrain-rules.md): `shotDiverted(s, sink, id, on)` in `src/core/sim/systems/arcade/terrain.ts` emits `projectileDiverted {x, y}` (kind 89, `src/core/sim/events.ts`) on the tick a shot enters an air patch (previous position `px, py` outside every patch). Still behind `TERRAIN_AIR_DIVERT_ENABLED` (false): no event, no SIM_VERSION bump, goldens unchanged. Follows [the dark slice](terrain-air-divert-dark-slice.md). Test: `terrain-air-divert-dark.test.ts`.
