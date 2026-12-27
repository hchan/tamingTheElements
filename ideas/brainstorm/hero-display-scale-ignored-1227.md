---
status: idea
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
