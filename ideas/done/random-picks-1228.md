---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# The arena's music and particles follow the arena, and each Bonus Stage element can come up.

Picks outside the fight rules, found while reading the code.

- Stage music and the stage particles were chosen from the player's hero element, not from the arena the match is in, so a fire
  hero heard the fire score on every arena, rematches included.
- A World Tour has nine stages, so its three Bonus Stages were always Ice, Earth, Fire: Air was in the list and never reached.

## Outcome
Both fixed. The score starts when the sim has drawn the arena (tick 1); score and particles follow a cast that swaps the
arena, as the floor does (joined with `every-stage-1228`, whose version of this fix was kept). A run's seed now says where its Bonus Stage cycle starts.

Tests, seen failing on the old code: `src/game/scenes/arena-setup.test.ts` (music and particles) and
`src/game/app/tour-bonus-leave.dom.test.ts` (the four elements).

## Files
`src/game/scenes/arena-setup.ts`
`src/game/scenes/arena-logic.ts`
`src/game/scenes/arena-setup.test.ts`
`src/game/app/tour-bonus.ts`
`src/game/app/tour.ts`
`src/game/app/tour-bonus-leave.dom.test.ts`
