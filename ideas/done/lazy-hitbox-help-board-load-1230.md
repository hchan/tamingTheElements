---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# A missing Hitboxes file is said, and one dropped Help Board request is asked for again

## Goal
No code file that fails to load leaves a control doing nothing, and one dropped request shows the player no error.

## Files
- `src/game/app/training.ts`
- `src/ui/screens/help.ts`
- `src/game/app/training-hitbox-lost.dom.test.ts`
- `src/ui/screens/help-board-dropped.dom.test.ts`

## Outcome
Two faults fixed, each with a test that failed before the change:
- Training whose hitbox file is gone left the Show hitboxes option doing nothing. It now says part of the game did not load.
  `src/game/app/training-hitbox-lost.dom.test.ts`
- Help's Board section showed "could not load" after one dropped request. It is now asked for again, like other screens.
  `src/ui/screens/help-board-dropped.dom.test.ts`

Left as is: the fight's sound cue file still fails quietly. No browser run.
