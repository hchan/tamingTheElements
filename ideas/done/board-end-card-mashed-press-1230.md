---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---
# The Board's end card is skipped by a mashed attack key

## Goal

The end card follows the last fight by itself and took confirm or cancel 300 ms after appearing, so a player still mashing
Enter, Space, A, B or Escape started a new game or left without reading who won.

## Files

- `src/game/scenes/Board.ts`
- `src/game/scenes/board-end-mash.dom.test.ts`

## Outcome

Confirm and cancel on the end card are now ignored until they have rested half a second, as on the other result cards.
Test: `src/game/scenes/board-end-mash.dom.test.ts`. No browser run and no real gamepad.
