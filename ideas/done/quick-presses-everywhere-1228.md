---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A held Enter or Space presses only the one button it was first pressed on

## Goal

A held Enter must not press whatever button takes the focus next (main menu after Back, Cancel after Find an opponent,
the second step of Give up, the lesson's done card, the Bonus Stage targets).

## Files

- `src/ui/keyboard.ts`
- `src/game/app/held-press.dom.test.ts`
- `ideas/done/quick-presses-everywhere-1228.md`

## Acceptance

Holding Enter or Space presses at most the one button it was first pressed on.

## Outcome

The menu keys cancel a repeated Enter or Space on a button or link, so the browser does not click it again.
Test: `src/game/app/held-press.dom.test.ts` (all six cases failed before the change). Not checked in a real browser.

Seen, not changed (`src/game/a11y/pause-dialog.ts` was in other hands): a mouse double click on "Give up" arms and
confirms it. Fix in `giveUpButton`: take the click event `e`, and when armed return early if `e.detail > 1`.
