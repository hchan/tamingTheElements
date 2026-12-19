---
status: done
priority: medium
added: 2026-12-11
---

# Terrain diverted gust fx

Parent: [archon-terrain-rules](../in-progress/archon-terrain-rules.md). `projectileDiverted` (kind 89) only has an audio cue. Add optional `diverted?(x, y)` to `TerrainSink`, let kind 89 through `TerrainFx.consume`, draw a pale-cyan gust swirl from a second pool in terrain-view. No announcer line; reduced motion gives a still mark. No src/core edit. Test: `terrain-fx.test.ts`.

Done: `TerrainSink.diverted?`, kind 89 let through `TerrainFx.consume`, `paintGusts` in terrain-view.ts (pool via createSparkPool, still mark under reduced motion). Test in terrain-fx.test.ts.
