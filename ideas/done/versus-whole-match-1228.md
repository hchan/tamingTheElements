---
status: done
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# With two players, either one can give up and the other is named the winner

## Goal

Play whole Versus matches (1v1, 2v2, 3v3; against the computer and two players on one computer) from the picker through rounds,
results, Rematch and Change fighters. Fix faults a player would notice. Found on reading: with two players, the pause menu's Give up
always counted as Player 1 giving up, so Player 2 pressing it was told "Player 2 wins!".

## Files

- `src/game/a11y/pause-dialog.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/scenes/arena-input.ts`
- `src/game/scenes/launch.ts`
- `src/game/app/arcade-versus-whole-match.dom.test.ts`

## Acceptance

- With two players on one computer either player can give up and the other is named the winner.
- Against the computer the pause menu keeps one Give up button.
- A test plays whole matches and checks the result against the match.

## Outcome

Two players now get "Player 1 gives up" and "Player 2 gives up", each asked again by name. Test:
`src/game/app/arcade-versus-whole-match.dom.test.ts` (the two two-player give-up cases failed before the fix).

The same test plays whole matches with bots on both seats (1v1 easy, normal, hard; 2v2; 3v3; two players at each size) through the
result, Rematch and Change fighters, and ten rematches for window and document listeners. No other fault was found there.
