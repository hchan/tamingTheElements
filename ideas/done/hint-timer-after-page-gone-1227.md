---
status: done
added: 2026-12-27
priority: high
class: bug
---
# First-fight hint timers stop once their page is gone

## Problem

The Pages deploy of 2026-12-27 was blocked although all 15,317 tests passed: the first-fight card's fade timer fired after a test's page had been torn down and threw "window is not defined", which fails the whole coverage job. It depends on timing, so it could block any deploy or full check at random. Players could not hit it: a real page always has its window.

## Files

- `src/game/app/first-run-hint.ts`
- `src/game/app/first-run-hint-page-gone.dom.test.ts`

## Acceptance

Every timer of the card does nothing once the page is gone; the test fails without the fix.

## Outcome

All timers in the module go through one helper that checks the page still exists. Test: `src/game/app/first-run-hint-page-gone.dom.test.ts` (red on the old code, green with the fix).
