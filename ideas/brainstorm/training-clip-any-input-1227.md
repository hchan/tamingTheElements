---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---
# A practice clip in Training records every way of playing and lasts as long as it was played

## Goal

A recorded dummy clip missed moves made with a gamepad or by clicking the action bar, and it was timed by the clock, so it came
out too long when the fight ran slower than full speed. Record the player's real command for each fight tick instead.

## Files

- `src/game/scenes/launch.ts`
- `src/game/scenes/Arena.ts`
- `src/game/app/training.ts`
- `src/game/app/training-setup.ts`
- `src/game/app/training-dummy.ts`
- `src/game/app/training-arena-testkit.ts`
- `src/game/app/training-page-testkit.ts`
- `src/game/app/training-clip-any-input-1227.dom.test.ts`
- `src/game/app/training-game-speed.dom.test.ts`
- `src/game/app/training-history.dom.test.ts`
- `src/game/app/training-leftovers-1224.dom.test.ts`
- `src/game/app/training-live.dom.test.ts`
- `src/game/app/training-moves-1227.dom.test.ts`
- `src/game/app/training-readout-1224.dom.test.ts`
- `src/game/app/training.dom.test.ts`

## Progress

- DONE slice: the running fight hands Training the command pair of every tick; the clip, the input history and the Motion line are
  taken from it.
