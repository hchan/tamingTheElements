---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# A Ladder fight that ran past the end of its season said "Up a rung!" beside a card showing rung 1

## Goal

The fight counts for the season it was started in, while the card drawn after it shows the new one. As the Daily Challenge does
over midnight, the note must say which one the result belongs to.

## Files

- `src/game/app/tour-challenges.ts`
- `src/game/app/tour.ts`
- `src/game/app/challenges-season-fight-1229.dom.test.ts`

## Outcome

The note adds that the season changed during the fight and names the season it counted for. Test:
`src/game/app/challenges-season-fight-1229.dom.test.ts` (failed before the fix). No real-browser run.
