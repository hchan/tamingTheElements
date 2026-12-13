---
status: done
added: 2026-12-08
---
# Share the stage element list in src/game

The literal ['fire','water','earth','air'] was copied in arena-logic, terrain-fx (twice), terrain-tiles and ambient-weather-view. Use terrain-fx's STAGE_ELEMENTS everywhere (arcade-pick's STAGE_CHOICES left alone: app layer).
