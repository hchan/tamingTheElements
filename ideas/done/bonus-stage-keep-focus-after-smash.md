---
status: done
added: 2026-12-01
---

# Bonus stage keeps focus after a smash

## Problem

Smashing a bonus target sets `b.disabled = true`, which drops keyboard focus to body, so keyboard players had to re-Tab after every hit.

## Proposed fix

After a smash, focus the next enabled `.bonusTarget`, or the field root (`tabindex=-1`) when none is left. No scoring change.

## Test

`bonus-stage-view.dom.test.ts`: focus the first target, activate it, expect `document.activeElement` to be the next target; after all smashed, the field. Confirmed failing without the change.

## Findings

Fixed in `src/game/app/bonus-stage-view.ts` (6 lines). The new test sits in the last describe block of the dom test file (named "bonus rewards store"); a nit, not moved.
