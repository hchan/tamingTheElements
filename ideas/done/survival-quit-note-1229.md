---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Quit to menu in the middle of a Survival run ended the run without saying so

## Goal

The pause menu of a Survival fight must say that quitting ends the run, before the player presses it.

## Files

- `src/game/a11y/pause-dialog.ts`
- `src/game/scenes/launch.ts`
- `src/game/scenes/arena-input.ts`
- `src/game/app/tour.ts`
- `src/game/app/tour-arena.ts`
- `src/game/app/arcade-survival.ts`
- `src/game/scenes/pause-quit-note.dom.test.ts`
- `src/game/app/survival-whole-run.dom.test.ts`

## Outcome

A line above Quit to menu, read with the link by screen readers, in Survival fights only. Tests:
`src/game/scenes/pause-quit-note.dom.test.ts`, `src/game/app/survival-whole-run.dom.test.ts` (failed before the fix). No
real-browser run or screenshot.
