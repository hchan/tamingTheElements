---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Two players: Rematch with a pad out hands Player 2's pad to Player 1

## Goal

Two players with two pads. Player 1's pad dies or is unplugged, then Restart or Rematch is used: the new fight deals the pads
afresh, so Player 2's pad moves Player 1's hero, and when Player 1 plugs back in their pad moves Player 2's.

## Files

- `src/game/platform/input/pad-join.ts`
- `src/game/scenes/arena-input.ts`

## Outcome

A two-player fight's seats carry to the next fight on the same teams. The hero picker and a new join deal them afresh.
Test: `src/game/app/two-player-rematch-seats.dom.test.ts` (failed first). No browser run, no real pads.
