---
status: idea
added: 2026-12-24
priority: low
class: visual
---

# Local two-player: the stun line and the Snag hint can cross Player 2's readout

## Problem
Found by reading the code, not seen in a frame. Player 1's stun/silence line (`drawStun` in src/game/hud/action-bar-view.ts,
centred, bottom at `panelTop - 6`, y 617) and the "Snag unlocked!" line (`captureHint` in src/game/hud/action-bar.ts, y 613)
sit in the rows of Player 2's readout (`readoutTop`, 565 to 617). The same was true of the readout's old row (582 to 634).

## Proposed fix
In local two-player, put both lines above the readout, as the refusal lines are (`twoPlayerSpot` in src/game/hud/swap-notice.ts).

## Test
Extend the two-player HUD check in tests/e2e/arcade-local.spec.ts with a stunned Player 1: the line covers no
`actionBar2Screen` slot.
