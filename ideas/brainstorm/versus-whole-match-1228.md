---
status: idea
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Play whole Versus matches and fix what a player would notice

## Goal

Play whole Versus matches (1v1, 2v2, 3v3; against the computer and two players on one computer) from the picker through rounds,
results, Rematch and Change fighters. Fix faults a player would notice. Found on reading: with two players, the pause menu's Give up
always counts as Player 1 giving up, so Player 2 pressing it is told "Player 2 wins!".

## Files

- `src/game/a11y/pause-dialog.ts`
- `src/game/a11y/pause-dialog.dom.test.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/scenes/arena-input.ts`
- `src/game/scenes/launch.ts`

## Acceptance

- With two players on one computer either player can give up and the other is named the winner.
- Against the computer the pause menu keeps one Give up button.
- A test plays whole matches and checks the result against the match.
