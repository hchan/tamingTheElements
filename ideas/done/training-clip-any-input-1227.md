---
status: done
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
- `tests/repo/no-orphan-game-modules.test.ts`

## Progress

- DONE slice: the running fight hands Training the command pair of every tick; the clip, the input history and the Motion line are
  taken from it.

## Outcome

`Arena` hands every tick's command pair to the launch (`onCommands`), and Training takes the dummy clip, both input histories and
the Motion line from it. The old wall-clock sampler of held keys is gone. A paused or hidden fight plays no tick, so nothing is
recorded then, and the game speed setting needs no correction of its own.

One change in behaviour: a tap shorter than a tick is in the clip on the one tick the fight got it (a quick Tab now records Run for
one tick).

Tests: `src/game/app/training-clip-any-input-1227.dom.test.ts` (all five failed before the change). The older Training dom tests
now drive fight ticks instead of fake time.

Browser check on the PC (temporary spec, removed afterwards; scripted gamepad through `navigator.getGamepads`, mouse click on the
action bar): the clip was 185 frames for 185 fight ticks, and the dummy played the stick, the click and the pad button back with
the same tick counts. Screenshots were looked at. The existing `tests/e2e/training-clip.spec.ts` passed in the same run.

Unproven: a physical gamepad, Firefox and Safari, and a pause or a slow machine in a real browser (both are covered by dom tests
only).
