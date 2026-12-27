---
status: done
class: bug
added: 2026-12-27
sim: no
size: S
blocked-by: none
priority: high
---

# Per-hero display scale never reaches the drawn body in a fight

Found by reading code (2026-12-27): `CharacterView.apply` sizes the body with `scale * displayScaleOf(sprite)`, but
`PoseLayer.character` (`src/game/views/pose-layer.ts`) re-fits every frame to `c.w * v.scale`, without the display scale. So
`DISPLAY_SCALE` (zephra 1.15, wispera 1.5, ouroth 0.55) never reaches the drawn body, while position, glow, shadow, halo and aura
use the scaled box: the body is the wrong size and off-centre in its own effects.

Fix: one owner for the drawn scale, read by the pose layer and by the views that hug the drawn body. Sim and hit boxes unchanged.

## Outcome

Done 2026-12-27. `CharacterView.drawnScale` is the one owner of the drawn scale; the pose layer and the views that hug the body
(`arcadeBodyScale`) read it. Test: `src/game/views/pose-layer-display-scale.test.ts`, with
`tests/repo/hero-body-scale-one-owner.test.ts` guarding the single owner.

Confirmed in the running game (1280x720, PC): drawn height before and after was Wispera 160 and 240, Zephra 96 and 110.4, Ouroth
180 and 99. `DISPLAY_SCALE` values are unchanged. Ouroth at 0.55 now draws about as wide as its sim box and reads small.
