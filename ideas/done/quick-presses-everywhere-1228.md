---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A held Enter or Space presses only one button, and a double-click no longer gives a fight away

## Goal

A held Enter must not press whatever button takes the focus next (main menu after Back, Cancel after Find an opponent,
the second step of Give up, the lesson's done card, the Bonus Stage targets).

## Files

- `src/ui/menu-keys.test.ts`
- `src/game/app/arcade-versus-leaks.dom.test.ts`
- `ideas/done/nothing-left-between-fights-1228.md`
- `src/ui/keyboard.ts`
- `src/game/app/held-press.dom.test.ts`
- `ideas/done/quick-presses-everywhere-1228.md`
- `src/game/a11y/pause-dialog.ts`
- `src/game/a11y/pause-dialog.dom.test.ts`
- `src/game/app/online-pad-leave.ts`
- `src/game/app/pad-live-fight.dom.test.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/scenes/arena-input.ts`
- `src/game/scenes/launch.ts`
- `src/game/app/arcade-versus-whole-match.dom.test.ts`
- `ideas/done/versus-whole-match-1228.md`

## Acceptance

Holding Enter or Space presses at most the one button it was first pressed on.

## Outcome

The menu keys cancel a repeated Enter or Space on a button or link, so the browser does not click it again.
Test: `src/game/app/held-press.dom.test.ts` (all six cases failed before the change). Not checked in a real browser.

A double-click on "Give up" (pause menu) or "Leave" (the gamepad's Online prompt) armed the button and confirmed it. The second
half of a double-click is now ignored, so it takes a separate click. Tests: `src/game/a11y/pause-dialog.dom.test.ts` and
`src/game/app/pad-live-fight.dom.test.ts` (both failed before the change).

This branch carries `versus-whole-match-1228`, which changes the same button.
