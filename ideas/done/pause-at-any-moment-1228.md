---
status: done
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Pausing a local fight holds everything that is on screen, at any moment

## Goal

Pause and resume a local fight (Versus, two players, World Tour, Survival, Training) at every moment. Found on reading: the
first-fight tips card and the two-player keys hint ran on wall-clock timers behind the pause menu, and the join key still worked
under it.

## Files

- `src/game/a11y/pause-dialog.ts`
- `src/game/app/first-run-hint.ts`
- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/join-in-screen.ts`
- `src/game/app/pause-holds-screen.dom.test.ts`
- `src/game/app/join-in-pad.dom.test.ts`
- `src/game/app/solo-second-pad.dom.test.ts`
- `src/game/app/solo-second-pad-setups.dom.test.ts`

## Acceptance

- The tips card and the two-player keys do not fade or appear under the pause menu, and get their full time again after it.
- Pausing, using the menu and resuming do not dismiss the tips card.
- The join key does nothing under the pause menu, and Escape there only resumes.

## Outcome

All three hold now. `readingTimer` in the pause dialog stops while the menu is up and starts again in full when it closes. Test:
`src/game/app/pause-holds-screen.dom.test.ts` (all six cases failed before the fix). The other three test files only gained
`isPauseDialogOpen` in their stand-in for the dialog.

Read and found sound: fight steps, countdown, Super freeze, knockout slow motion, tag and assist, last second and result beat all
run on sim ticks; resume has no catch-up; Restart and Give up cannot act twice.

Left as is, not checked in a browser: the bonus stage has no pause (Escape leaves to the menu, the stage stays owed), and a window
that loses focus during Loading starts the fight unpaused.
