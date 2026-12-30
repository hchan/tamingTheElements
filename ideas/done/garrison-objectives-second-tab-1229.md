---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# An open Garrison or Objectives page follows what a second tab saves

## Goal

A Garrison left open while a second tab plays keeps the old heroes, levels and team size (a Snagged hero is missing, and after a
new game there a fight from the old list gives no XP). An open Objectives page keeps the old count and offers no
"Begin next chapter".

## Outcome

Both pages are redrawn when another tab writes the save; the pick (as far as the heroes and team size allow) and the keyboard
focus stay. Test: `src/game/app/garrison-two-tabs-1229.dom.test.ts` (failed on the old code). No browser run, not tried in two
real tabs.
