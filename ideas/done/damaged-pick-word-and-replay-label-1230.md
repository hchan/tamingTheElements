---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# A damaged stored word no longer blanks a dropdown, and a damaged replay no longer shows NaN

## Goal

Damaged browser storage must leave the pickers and replay lists readable.

## Files

- `src/ui/screens/arcade-versus.ts`, `src/ui/screens/kept-pick.ts`
- `src/game/app/replay-viewer.ts`, `src/game/app/training-panel-model.ts`
- `src/game/app/damaged-pick-word.dom.test.ts`, `src/game/app/damaged-replay-label.dom.test.ts`

## Outcome

A stored word that a Versus or World Tour dropdown does not offer now leaves the first option instead of a blank.
A saved replay with an unreadable length or date is listed without it. The Online screens' other stored keys
(backdrop counter, left-page note, resting deadline) were probed with damaged text and needed no change.
Tests: `src/game/app/damaged-pick-word.dom.test.ts`, `src/game/app/damaged-replay-label.dom.test.ts`.
