---
status: done
added: 2026-12-23
sim: no
size: S
priority: low
---

# Wire the luminance chip into the arena HUD

Draw `luminanceChipAt(tick)` (src/game/hud/luminance-chip.ts) in the arena scene HUD once `LUMINANCE_SIM_ON` is flipped; needs a screenshot.

Progress: code merged; owed: real-game screenshot with LUMINANCE_SIM_ON forced, when the PC is back.

Progress 2026-12-23: PC back. Screenshot .scratch/shots/luminance-chip.png with LUMINANCE_SIM_ON forced true: the arena HUD shows a "DAY" chip (dark box, right of the round timer, under the top bar) beside the FIGHT! banner; no console errors. Chip test fails with the view stubbed out (src/game/hud/luminance-chip-view.test.ts, 1 of 3) and passes restored. Flag stays false.

Correction 2026-12-24: that "DAY" chip was the old sky badge, not this chip. The chip had never appeared: Arena.ts mounted it inside the SHUTDOWN handler and passed it `view.tick`.

## Outcome

The chip mounts with the Arena's lazy views (Arcade matches), lives on the Hud scene, follows `gameTick`, goes on shutdown, and steps aside under the super banner. It sits left of the centre column (right edge x 560, y 146): at the first position (640, 96) the join-in prompt covered it. Tests: `src/game/hud/luminance-chip-view.test.ts` (view tick 1600, gameTick 1400 reads "Morning: Air favoured"), `src/game/scenes/arena-lazy-views.test.ts` (mounted at start), `src/game/scenes/arena-luminance-chip.dom.test.ts` (not at shutdown). Real-game picture with the chip forced on (PC, 1280x720, Versus): "Morning: Air favoured" clear of the HUD; during the Round 1 intro the name card's plate dims the word "Dawn:". `LUMINANCE_SIM_ON` stays false. Not seen in a picture: the chip beside a filling weather-charge chip, and the longest label.

