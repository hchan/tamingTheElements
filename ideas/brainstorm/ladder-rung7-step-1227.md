---
status: idea
added: 2026-12-27
priority: medium
sim: no
size: S
---
# The Ladder gets much harder all at once at rung 7

## Problem

Measured in ideas/done/challenge-modes-difficulty-1227.md: from rung 6 to 7 the foe turns Normal and the `masher` bot goes from 23 to 1
win of 24, the `hard` bot from 24 to 15. A loss never drops below rung 7, so a player who gets there cannot go back to easy foes.

## Files

- `src/game/app/climb-model.ts`
- `src/game/app/tour-challenges.ts`
- `tools/sim/tour-modes-cli.ts`
- `docs/REPO-MAP.md`
- `ideas/done/challenge-modes-difficulty-1227.md`

## Plan

Rungs 7 and 8 get the player edge ("You up"), as the first Normal stage of World Tour does, and the Challenges card says so.

## Test

The Ladder pick for rungs 6, 7, 8, 9 and 15, and the card text at rung 7 against rung 9.

## Acceptance

The edge is in the pick on rungs 7 and 8 only, the card says so (also after a loss that lands there), and rungs 7 and 8 are measured again.
