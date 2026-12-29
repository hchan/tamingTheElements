---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: visual
---

# Floor art under the arena when the camera zooms out

## Goal

When the two fighters are far apart the camera zooms out and sees below the 720 px arena (down to y 900 at the lowest zoom). A flat, untextured strip showed there. It was the flat fill of `ideas/done/qa-r84-black-strip-1280x720.md`, which only had to stop the strip being black; the floor should reach the bottom edge at every zoom.

## Files

`src/game/fx/terrain-floor.ts`, `src/game/fx/arena-camera.ts`, and the floor washes that stopped at the arena's bottom edge: `earth-light.ts`, `stage-noise.ts`, `floor-light.ts`, `terrain-view.ts`, `terrain-view-frame.ts`, `ambient-overlays-view.ts`, `terrain-ambient.ts`, `terrain-clouds.ts`.

## Outcome

Each stage draws a vertically mirrored copy of the bottom of its painted floor below the seam (one static image, `FLOOR_OVERHANG_H`), with the veil, grain, floor light, light lift, air sky, earth, air and lightning washes reaching the same depth. The flat fill stays behind it. Hazards, traps and gems are not mirrored. The Void fight has no painted floor and is unchanged.

Test: `src/game/fx/terrain-floor-overhang.test.ts`. Real-game shots at the lowest zoom: `.scratch/shots/before/replay-1920.png`, `.scratch/shots/after/replay-1920.png`.
