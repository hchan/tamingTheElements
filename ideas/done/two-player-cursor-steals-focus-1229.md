---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Two players: Player 2's cursor takes Player 1's keyboard focus

## Goal

On the two-player hero picker each player moves their own cursor. Player 2's moves also moved keyboard focus, so Player 1's
Enter picked the hero under Player 2's cursor, and focus left the Fight button.

## Files

- `src/ui/screens/roster-view.ts`

## Outcome

Only Player 1's cursor moves keyboard focus. Player 2's tile is still scrolled into view and announced.
Test: `src/ui/screens/roster-view-two-player-focus.dom.test.ts` (failed first). No browser run.
