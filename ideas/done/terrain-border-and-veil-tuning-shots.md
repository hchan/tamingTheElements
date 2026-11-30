---
status: done
added: 2026-11-29
sim: no
parent: tilemap-environments
---

# Terrain: tune patch-border and air-veil strength with before/after shots

From the tilemap-environments builder reports (2026-11-29). The autotile patch border (0.34 alpha, 14 px fade) and the air-stage veil (details 0.45, veil 0.32) were picked without side-by-side shots; the border is subtle on earth, and fire/water/air borders were never opened.

Do: capture idle shots for all four element stages with the border on and off, and the air stage with veil 0 / 0.32 / 0.5, in one headless fixed-tick spec run (extend tests/e2e/arcade-floor-contrast-shots.spec.ts; shots under .scratch/). Pick the strengths where the fighters, patch rings and HUD still read clearly, move the constants into the existing constants in src/game/fx/terrain-tiles.ts with a pinning test, and have the art-director agent look at the sheet.

Non-sim, view only. Files: src/game/fx/terrain-tiles.ts, terrain-floor.ts, terrain-tiles.test.ts, the floor-contrast spec.

## Progress (2026-11-29)
Shots in .scratch/terrain-tuning/. Air veil 0.32 -> 0.5 (fighter and rings read best, still grim); border 0.34 / 14 px kept (fire reads strongly, water/earth subtle but clean). Constants now in terrain-tiles.ts, pinned. Art-director sheet review not done (coordinator).
