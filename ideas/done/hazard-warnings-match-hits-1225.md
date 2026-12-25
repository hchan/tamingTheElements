---
status: done
priority: medium
added: 2026-12-24
class: bug
sim: no
size: S
---

# Stage hazard drawings match when and where they hurt

What a player sees of a stage hazard must match when and where it hurts. The sim is right and unchanged; only the drawing
changes (`src/game/fx/hazard-view.ts`). From the arena hazards truth check (1224):

1. The rockfall warning ring is much flatter than the 112 px hit box.
2. The lava column and fallen rock stay fully drawn for the 20 active ticks after the single strike tick.
3. The rockfall dust is written for 25 ticks but the hazard is gone after 20, so its tail is cut.
4. Compare the lava lane, tide and wind band warnings with their hit regions; fix mismatches over about 15 px.

## Outcome

Drawing only; `src/core` is untouched. Tests: `src/game/fx/hazard-view.test.ts` (runs the real sim, stands a fighter on spots
around each drawing and checks it is caught exactly when inside; 18 of the 43 fail on the old drawing code).

- Warnings now cover `hazardReach`: the sim box grown by half the local fighter's width each side and its height downward,
  cut to the playfield. With two local players the larger size is used.
- Rockfall is a rounded square (16 px corners), not a ring: an ellipse leaves the corners of the square hit region outside.
  An inner outline grows with the countdown and meets the rim at the strike.
- Lava column and fallen rock fade over the active ticks after the single strike. Tide and wind stay until they end.
- Rockfall dust finishes all its ticks after the hazard is gone. Markers still report the sim box.

Hit region (where the feet are caught), 80x80 fighter on the 1920x440 playfield:

| hazard | hit region | drawn before | drawn after |
| --- | --- | --- | --- |
| Rockfall (112x112 box) | 192x192 | floor ellipse about 179x61, plus a 112x112 outline | 192x192 |
| Lava lane (96 wide) | 176 wide | 96 (40 px short each side) | 176 (the strike column stays 96) |
| Tide | 1920x440 | 1920x440 | unchanged, no mismatch |
| Wind band (120 tall) | 200 tall | 120 (80 px short below) | 200, cut at the playfield bottom |

A 160x160 fighter gets rockfall 272x272, lava 256 wide, wind 280 tall.

Browser run on the PC, 2026-12-24: passed, 13 pictures (warning, strike and 10 ticks later on all four stages), viewed by the
coordinator: each warning covers the band that then strikes. No art-director look.

Not proven: the region is sized
for the local player's fighter, so a differently sized foe's reach is not exact. Rock chevrons are unmoved and can sit
under the HUD near the arena top.
