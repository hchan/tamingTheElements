---
status: done
added: 2026-12-30
priority: medium
class: bug
---

# Local two-player: why Player 2's Dash and Charge are refused is unreadably small

## Problem

While Player 2 is stunned or rooted the boxes of the small readout said "Can't dash: rooted" or "Can't charge: stunned" on two
lines and were squeezed to the 52 px box: under half size. "Run: break free" was the same.

## Outcome

The small readout keeps only the reason ("stunned", "rooted") on the already shaded box, and stacks "Break free". Player 1's bar
is unchanged. Test: `src/game/hud/action-bar-slot-art.test.ts` (real sim stun; text widths are a 9 px a character stand-in).
Screenshot (temporary spec, removed): `.scratch/remote-e2e/20261230-141352-short-795432/`, both boxes read "stunned".
