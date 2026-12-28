---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Quick and badly timed presses do not skip or undo screens

## Goal

A held Enter must not press whatever button takes the focus next (main menu after Back, Cancel after Find an opponent,
the second step of Give up, the lesson's done card, the Bonus Stage targets).

## Files

- `src/ui/keyboard.ts`

## Acceptance

Holding Enter or Space presses at most the one button it was first pressed on.
