---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Training, the Board and the replay viewer hold up under random play

## Goal

Play Training, the Board and the replay viewer by seeded random actions in tests, check the state after each one, and fix the
faults a player can reach. A clean result for one of the three is valid.

## Files

- `src/game/scenes/arena-playback.ts`
- `src/game/app/training-clip.ts`
- `src/game/app/training-drills.ts`
- `src/game/app/training.ts`
- `src/game/scenes/replay-playback-random-1228.test.ts`
- `src/game/app/training-restart-1228.dom.test.ts`
- `src/game/app/training-random-1228.dom.test.ts`
- `src/game/scenes/board-random-1228.dom.test.ts`

## Acceptance

Each fault fixed has a test that fails before its fix.

## Outcome

Three faults fixed:

- In the replay viewer, Step did nothing on every other press at 0.5x (the first one included) and moved two frames at 2x. It
  now pauses and moves one frame at any speed. Test: `src/game/scenes/replay-playback-random-1228.test.ts`.
- In Training, "Record dummy" pressed again while the dummy played a clip left it playing the old clip while the panel said
  there was none. The dummy now stands until the new clip is ready. Test: `src/game/app/training-restart-1228.dom.test.ts`.
- In the "Punish the counter" drill, "Reset position" and Restart kept the dummy's last counter, so the first combo of the fresh
  fight counted as a punish. Test: `src/game/app/training-restart-1228.dom.test.ts`.

The Board showed no fault: random keys, pad, blurs, fights won, lost, given up and failed, leaving and reopening, at every
computer level (`src/game/scenes/board-random-1228.dom.test.ts`). The replay viewer's buttons and file loading showed no fault
besides Step. Training's random run is `src/game/app/training-random-1228.dom.test.ts`.

Not run in a browser.
