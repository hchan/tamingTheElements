---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---
# A replay at 0.5x shakes: fighters and shots step back and forth

## Goal

Slow motion shows each move once, moving forward.

## Files

- `src/game/scenes/arena-playback.ts`
- `src/game/scenes/Arena.ts`
- `src/game/scenes/replay-slow-motion.dom.test.ts`

## Outcome

At 0.5x one sim tick lasts two driver ticks, but the drawing still used the driver's fraction, so every move was drawn,
rewound and drawn again (276 backward steps in 400 frames of a recorded fight). The fraction now covers both driver ticks.

Test: `src/game/scenes/replay-slow-motion.dom.test.ts`.
