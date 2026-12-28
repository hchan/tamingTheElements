---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# A fight that cannot start in Training or a replay says so and leaves a way on

Stability hunt outside a running fight (`src/game/app`, `src/game/platform`): rejected promises nobody hears, click
handlers that stop half way, gamepad polling that dies, a lost graphics context around the start of a fight.

The case found: Phaser can refuse to start after `detectWebgl` passed. Training heard nothing (empty box, no words, pad
menu keys kept standing down), and a failed restart left a destroyed fight behind for the next replay to wait on for
ever. The replay viewer blamed the file ("Invalid replay").

## Files

- `src/game/app/training.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/training-start-fail.dom.test.ts`
- `src/game/app/replay-viewer-start-fail.dom.test.ts`

## Outcome

Fixed, each with a test that fails on the old code:

- Training says "Training could not start" with Back to menu, a pad can use the page again, and Reset position tries
  again. A failed restart no longer makes a later screen wait for ever. `src/game/app/training-start-fail.dom.test.ts`
- The replay viewer says the replay could not start and to reload, and leaves no empty game box.
  `src/game/app/replay-viewer-start-fail.dom.test.ts`

Unproven: no browser run and no screenshot; the refusal is injected, not produced by a real graphics card.
