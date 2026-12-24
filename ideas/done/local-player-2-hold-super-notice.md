---
status: done
added: 2026-12-24
priority: low
class: bug
---

# Local Player 2 gets no "Hold Super" notice on an early release

## Problem
In local two-player both Super boxes fill, but `checkSuperHold` (src/game/scenes/swap-feedback.ts) calls `noteAction` only for the local side, so Player 2 lets go too early and is told nothing. Found by reading the code while capturing the hold cue; the screenshot run did not exercise it.

## Proposed fix
Show the line for whichever local player released, placed or worded so the two players can tell whose it is.

## Test
A unit test of an early release by team 1 with `bothPlayers` set.

## Outcome
`checkSuperHold` now counts each player's hold on its own, so Player 2's early release shows "Player 2: Hold Super" in their
own line on the right; Player 1's line stays up beside it. Tests: src/game/scenes/super-hold-notice.test.ts and
tests/e2e/arcade-local.spec.ts. Real-game shot: .scratch/shots/after/p2-early-1920x1080.png in the fix worktree.
