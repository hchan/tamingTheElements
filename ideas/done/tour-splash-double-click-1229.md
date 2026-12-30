---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# A double-click on Fight keeps the versus splash

## Goal

The second half of a double-click on Fight does not skip the splash it opened.

## Files

- src/game/app/tour.ts
- src/game/app/tour-splash-double-click.dom.test.ts

## Outcome

The splash ignores a click whose count is above one. Test: `src/game/app/tour-splash-double-click.dom.test.ts` (failed on the old code).
