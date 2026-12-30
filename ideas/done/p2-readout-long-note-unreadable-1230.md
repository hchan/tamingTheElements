---
status: done
added: 2026-12-30
priority: medium
class: bug
---

# Local two-player: a long note shrinks Player 2's readout to unreadable text

## Problem
Player 2's mirrored boxes are 52 px. Key and note are one text object, squeezed to its widest line, so "Rime Urchin 0/2"
or "Weather 0%" came out about 6 px tall at 1280x720 (worse at 1024x768), with the key letter shrinking too.

## Proposed fix
In the mirrored readout only, a note longer than 9 characters drops to its count, timer or percent.

## Test
A unit layout check: the drawn line and its scale for long notes in the mirrored bar.

## Outcome
`mirrorNote` in src/game/hud/action-bar-slot-art.ts; two words ("Run Away", "Super 0%") stack and are squeezed to the box height. Player 1's bar is unchanged.
Test: src/game/hud/action-bar-slot-art.test.ts.
