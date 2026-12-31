---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# The New game intro no longer writes over a save another tab imported or started meanwhile

## Goal

Two tabs: an import or new save made in one while the other plays the New game intro must not be replaced without asking.

## Outcome

New game reads the save again before writing; a game stored since it asked is asked about again, and declining keeps it.
Test: `src/game/app/new-game-asks.dom.test.ts`. An import of the same game (same creation time) is not seen as another.
No browser run, not tried in two real tabs.
