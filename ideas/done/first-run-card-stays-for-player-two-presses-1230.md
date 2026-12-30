---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Player 2's first press takes Player 1's first-fight card away

## Goal

With two players the "First blood" card names Player 1's controls, but any press by Player 2 faded it at once and marked it
seen for good. Player 2's keys no longer do, nor does a pad that is not the one Player 1 plays on.

## Files

- `src/game/app/first-run-hint.ts`
- `src/game/app/first-run-hint-two-players.dom.test.ts`

## Outcome

Test: `src/game/app/first-run-hint-two-players.dom.test.ts` (3 cases failed before the fix, and later 1 more for both players on
pads, where only the pad seated for Player 1 counts). No real browser run.
