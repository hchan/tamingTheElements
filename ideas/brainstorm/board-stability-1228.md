---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A Board game survives leaving, reloading and every way a square fight can end

## Goal

Play whole Board games in tests and look for faults a player would notice: a lost or repeated turn, a wrong winner, a stuck
board, or a saved game that comes back wrong after leaving or reloading in the middle of a square fight.

## Files

- `src/game/app/board-run.ts`
- `src/game/app/board-fight.ts`
- `src/game/app/board-controller.ts`

## Acceptance

- Whole games play to a result from several seeds, with leaving, reloading and draws mixed in. Each fault found has a test that
  fails before its fix. A clean result is valid.
