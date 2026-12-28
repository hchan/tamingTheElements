---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A Board game comes back as it was after leaving or reloading, and a damaged save no longer leaves a stuck board

## Goal

Play whole Board games in tests and look for faults a player would notice: a lost or repeated turn, a wrong winner, a stuck
board, or a saved game that comes back wrong after leaving or reloading in the middle of a square fight.

## Files

- `src/game/app/board-run.ts`
- `src/game/scenes/board-whole-game.dom.test.ts`
- `ideas/brainstorm/board-nexus-fight-plain-void-stage.md`

## Acceptance

- Whole games play to a result from several seeds, with leaving, reloading and draws mixed in. Each fault found has a test that
  fails before its fix. A clean result is valid.

## Outcome

Test: `src/game/scenes/board-whole-game.dom.test.ts`. Whole games from 8 seeds, left and reopened before every turn and during
every square fight, matched the rules at every step: no fault in normal play. One fault needs a damaged save: a game marked as
unfinished but with a winner, or with no pieces for the side to move, was resumed and could not be played on (on the computer's
turn there was no way out, and it came back on every visit). Such a save is now treated as unreadable: a new game starts, with the
usual notice. Its four cases failed before the change.

Seen by reading the code and filed, not fixed: a Nexus fight is drawn on an element stage (`board-nexus-fight-plain-void-stage`).
