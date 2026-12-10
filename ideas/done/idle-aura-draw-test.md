---
status: done
added: 2026-12-08
sim: no
size: S
---

# Direct test for idle-aura-draw

`src/game/fx/idle-aura-draw.ts` (split out of idle-aura-view.ts) has no direct test. Add `src/game/fx/idle-aura-draw.test.ts` using `recordGfx` and a fake image: assert drawLines, drawHalos and drawParts issue the expected calls for a simple input (counts and key args), plus `haloAlpha`, `HALO_SCALE` and `PART_LIFT`. Test file only, no product code change.
