---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# No Nexus hold warning after a Board fight

## Goal

Three turns on the Nexus win the Board game, and the only sign of the count is the line "Nexus held for N of 3 turns". A plain step said it; a turn that ended in a fight did not, so taking the Nexus by attack, or holding it while another hero fought, advanced the count in silence and the game could end without the warning.

## Files

`src/game/scenes/Board.ts`, `src/game/app/board-controller.ts`.

## Outcome

The line after a fight now ends with the hold count for the side that moved, as the line after a step does. Test: `src/game/scenes/board-nexus-after-fight.dom.test.ts`.
