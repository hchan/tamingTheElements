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
seen for good. Player 2's keys no longer do, nor does a pad while Player 1 plays by keys.

## Files

- `src/game/app/first-run-hint.ts`
- `src/game/app/first-run-hint-two-players.dom.test.ts`

## Outcome

Test: `src/game/app/first-run-hint-two-players.dom.test.ts` (3 cases failed before the fix). Not covered: both players on pads
(Player 2's pad still sends the card away). No real browser run.
