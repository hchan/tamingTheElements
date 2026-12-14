---
status: done
priority: low
added: 2026-12-14
sim: no
size: S
---

# p3d-lunge-ghost-recede

Goal: The lunge afterimages fall back into depth. A pure `ghostRecede(u)` returns a scale from 1 down to about 0.9 and a small upward shift; up the screen reads as farther away in this arena. `PoseVfx.afterimage` stores each ghost's start position and scale. `frame()` scales each ghost about its feet (the images have origin 0,0, so the position must be adjusted) while it fades as it does now. Reduced motion is unchanged, since there are no ghosts then.

Files: src/game/views/pose-vfx-math.ts, src/game/views/pose-vfx-math.test.ts, src/game/views/pose-vfx.ts

Test: `ghostRecede` gives 1 and 0 at u=0, ends near 0.9 and shifted up at u=1, never increases, and stays finite. `pose-vfx` still passes its existing tests.

Acceptance: A real-game screenshot of a lunge trail shows the ghosts shrinking. `gate:fast` is green.
