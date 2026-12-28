---
status: done
added: 2026-12-28
priority: medium
size: S
sim: no
class: bug
---
# Pressing New tour keeps the tour in progress until Start tour is pressed

## Goal

A player with a World Tour in progress sees Resume and New tour. New tour erases the saved run on that one press, before any team is
started, so pressing it to look around and then Back, Escape or Main Menu loses the whole run. The saved run must stay until Start tour
replaces it. Play again on the victory and game over cards is unchanged.

## Files

- `src/game/app/tour.ts` the resume card's New tour only opens the team picker
- `src/game/app/tour.dom.test.ts` and `src/game/app/tour-full-run.dom.test.ts` cover leaving the picker and starting the new run

## Outcome

New tour on the resume card now only opens the team picker; the saved run is replaced by Start tour. Leaving the picker offers Resume again.
Test: `src/game/app/tour-full-run.dom.test.ts` (failed before the fix, with the changed case in `src/game/app/tour.dom.test.ts`).
