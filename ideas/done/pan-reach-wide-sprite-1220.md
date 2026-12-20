---
status: done
added: 2026-12-20
priority: medium
class: bug
---

# Pan reach for wide sprites (vortigal)

Goal: the arena camera pan keeps wide sprites (vortigal, sprite aspect 1.74) fully in view at the arena edges.

## Outcome

No defect found, no code change, no test (a class: bug idea normally names one; there is nothing to fail).

Measurement from the repo data, not a run: `arena-pan.ts` sets `reach = arcadeHeroScale(h) * w / 2`, the half-width of the visual box the sprite is fitted into (`fitToBox`). Vortigal is size 150, so its sim box is 120 x 120 and `arcadeHeroScale(120)` = 200/120 = 1.667: reach 100. The measured idle overhang beyond the sim box in `CHARACTER_DRAWN_EXTRA_PX` (src/core/data/size.ts) is 39/41 per side, and a 1.667x box already overhangs the sim box by 60 * 0.667 = 40 per side. So the drawn vortigal is the visual box, never wider than the box the pan uses; the margin is 160 + (100 - 40) = 220 from the fighter centre against a drawn half-width of about 100. The aspect 1.74 is the sheet frame's own padding (boxed frame, `frameBox`), not extra reach.

Not covered: attack frames (the wall-hold note says the worst attack frames are brief) and ouroth, whose measured overhang (69) exceeds its box scaling (200 wide box at 1.25x gives 25); that one would need its own measurement. The pan edge guard (`CAMERA_EDGE_GUARD` 48) is smaller than any hero's drawn half-width, but it only acts during a combo launch catch-up and is unchanged here.
