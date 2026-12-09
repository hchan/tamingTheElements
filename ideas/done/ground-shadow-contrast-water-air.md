---
status: done
added: 2026-12-01
sim: no
size: S
---

# Ground shadow contrast on water and air stages

Source: follow-up (a) of `arena-floor-contrast-air-water`: Echo and Curomo blend into the water and air floors.
Fighters already have a ground shadow (`character-view.ts` `placeShadow`); on the pale floors it is too faint.
Make it darker and wider on water (alpha x1.3, width x1.15) and air (x1.5, x1.2), clamped to 0.9; fire and earth unchanged.
View only, `src/game/views` (no terrain-tiles.ts or terrain-floor.ts edits).
