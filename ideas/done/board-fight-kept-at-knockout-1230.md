---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# A Board contest is kept when the page is left after the knockout

## Goal

Back, reload or tab close between a Board contest's knockout and its result left the saved game as it was before the fight, so a
lost contest could be fought again (and a won one was forgotten). World Tour and the Ladder already store at the knockout.

## Files

- `src/game/scenes/board-fight-runner.ts`
- `src/game/scenes/Board.ts`
- `src/game/app/board-fight.ts`
- `src/game/scenes/board-fight-leave.dom.test.ts`

## Outcome

Test: `src/game/scenes/board-fight-leave.dom.test.ts` (three cases failed before the fix).

The knockout now saves a copy of the run with the move played; the result then writes the same state. A fight left before the
knockout still leaves the board as it was. No change to the screen. Unproven: a real reload in a browser during the K.O. banner.
