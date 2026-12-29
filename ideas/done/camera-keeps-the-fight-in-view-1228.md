---
status: done
added: 2026-12-28
priority: medium
class: bug
---

# The arena camera keeps the fighters in the picture and comes back to rest

## Files

- `src/game/fx/arena-camera.ts`
- `src/game/fx/arena-camera.test.ts`
- `src/game/fx/arena-pan.ts`
- `src/game/fx/arena-pan.test.ts`
- `src/game/fx/arena-pan.framing.test.ts`
- `src/game/fx/camera-shake.ts`
- `docs/FUN-DESIGN.md`
- `docs/ARCHITECTURE.md`
- `ideas/done/camera-keeps-the-fight-in-view-1228.md`

## Outcome

View only: no sim, hash or netcode change. Tests: `src/game/fx/arena-pan.framing.test.ts` (real Arcade matches) and
`src/game/fx/arena-camera.test.ts`. Each of these failed on the old code:

- With Reduce motion on, heroes far apart were off screen (zoom was fixed at 1). The camera now cuts, without easing, to
  the whole arena while they do not fit, in 1v1, 2v2 and 3v3.
- The K.O. punch-in could push the winner right out of the picture when the fallen hero was far away.
- A long frame that ended the punch-in left the camera zoomed in.
- A window resize while a hero was down left the camera on the plain 16:9 framing.
- A window narrowed while zoomed out eased from the old picture, with the heroes cut for a few frames.
- A new round slid across from where the last one ended instead of starting framed.
- A screen shake at a side wall showed black past the end of the arena.

Checked and fine, so unchanged: in 18 scripted bot matches (1v1, 2v2 and 3v3, with and without Reduce motion) no standing
hero's drawn body left the picture, and without Reduce motion the camera only jumped at a new round. That was a one-off
probe, not a kept test.
