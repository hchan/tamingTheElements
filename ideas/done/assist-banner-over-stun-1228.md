---
status: done
class: visual
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The ASSIST call now stands beside the stun line instead of under it

## Goal

In a 2v2 fight, when a super lands while the partner is called in, the big stunned notice above the action bar partly covers the
ASSIST banner. Both should be readable at the same time, in the usual window sizes, without covering the fighters more than now.

## Files

- `src/game/hud/stun-call-spot.ts`
- `src/game/hud/action-bar-view.ts`
- `src/game/hud/action-bar-view.test.ts`
- `src/game/fx/hyper-banner-view.ts`
- `src/game/fx/hyper-banner-view.test.ts`
- `docs/qa/assist-banner-over-stun-1228.png`

## Progress

- DONE slice: reproduce, place the two lines apart, and take a real-game picture.

## Outcome

Confirmed in the real game: both were centred on the same row and the stun plate covered the lower half of ASSIST. The stun line
stays where it was. While it shows, the ASSIST call (and the HYPER counter, which is the same text) goes just right of it on the
same row, shrinking only if the room up to the screen edge is short, and stays there until the next call. The local two-player
stun rows are higher, so nothing moves for them.

Picture: docs/qa/assist-banner-over-stun-1228.png (1280x720, 2v2). Also checked on screen at 900x700, 800x1000 and Display Size
Largest. Those pictures show the call at the first, largest frame of its pop, because a manual-step match counts as paused. 1v1
and the HYPER labels are covered by the unit tests only, not pictured.

Tests: `src/game/fx/hyper-banner-view.test.ts` and `src/game/hud/action-bar-view.test.ts`. The temporary picture spec was removed.
