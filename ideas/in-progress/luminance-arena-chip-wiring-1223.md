---
status: in-progress
added: 2026-12-23
sim: no
size: S
priority: low
---

# Wire the luminance chip into the arena HUD

Draw `luminanceChipAt(tick)` (src/game/hud/luminance-chip.ts) in the arena scene HUD once `LUMINANCE_SIM_ON` is flipped; needs a screenshot.

Progress: code merged; owed: real-game screenshot with LUMINANCE_SIM_ON forced, when the PC is back.

Progress 2026-12-23: PC back. Screenshot .scratch/shots/luminance-chip.png with LUMINANCE_SIM_ON forced true: the arena HUD shows a "DAY" chip (dark box, right of the round timer, under the top bar) beside the FIGHT! banner; no console errors. Chip test fails with the view stubbed out (src/game/hud/luminance-chip-view.test.ts, 1 of 3) and passes restored. Flag stays false.
