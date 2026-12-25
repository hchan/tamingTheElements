---
status: in-progress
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
