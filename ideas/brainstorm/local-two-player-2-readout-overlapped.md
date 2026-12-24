---
status: idea
added: 2026-12-24
priority: medium
class: visual
---

# Local two-player: the notice and the group headers are drawn over Player 2's readout

## Problem
Seen in the real-game frames of the late Super hold (PC, 1920x1080, `tests/e2e/arcade-local.spec.ts` run with `SHOT_DIR`):
Player 1's "Hold Super" notice (src/game/hud/swap-notice.ts, left end, y 604) lands on Player 2's Blast, Flame and elemental
boxes, so it reads as Player 2's. The same spot serves every other refusal line. Also the main bar's HERO, COMMON and TEAM
headers cross the bottom edge of Player 2's boxes, COMMON next to Player 2's Super box.

## Proposed fix
In local two-player, lift the notice above Player 2's readout (or move it to the right of it), and give the headers and the
readout their own rows.

## Test
A PC e2e check that the notice box and the header texts do not intersect any `actionBar2Screen` slot, with before and after shots.
