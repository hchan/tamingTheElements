---
status: done
priority: low
added: 2026-12-08
---

# Test mountTileFloor with a stub scene

sim: no | size: S | test-only

src/game/fx/terrain-floor.test.ts: mountTileFloor builds a tile floor for a terrain stage, none for stage 0, and destroy tears the objects down. Reuses terrain-view-testkit fakeScene.
