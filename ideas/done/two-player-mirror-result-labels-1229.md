---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: visual
---

# Two players: the result says which mirror card and which score is whose

## Goal

With the same hero on both sides the two result cards look and read alike. The winner's card is on the left, so after a
Player 2 win the score "Rounds 0-2" reads as if the left card had won none.

## Files

- `src/game/app/arcade-results-view.ts`
- `src/game/app/arcade-results-view.test.ts`

## Outcome

In a two-player mirror fight the cards read "P1: ..." and "P2: ...". In every two-player fight the score reads
"Rounds: P1 0, P2 2". One-player results are unchanged. Test: `src/game/app/arcade-results-view.test.ts` (failed first).

Real game on the PC at 1280x720, Player 2 winning a mirror match: `docs/qa/two-player-mirror-result-1229.png`. Taken with
a throwaway spec (not committed; long gate if ever kept). In the picture the winner's longer name wraps to two lines.

Not checked: a team mirror, a draw, other window sizes.
