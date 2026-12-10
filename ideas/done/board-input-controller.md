---
status: done
added: 2026-12-10
sim: no | size: S
priority: low
---

# Archon board, slice D: input controller

Wiring part of slice D of [archon-board-layer](../brainstorm/archon-board-layer.md), per [docs/design/archon-board.md](../../docs/design/archon-board.md).

Done: `src/game/app/board-controller.ts`, a reducer `boardInput({run, cursor}, action)` for `dir`, `confirm`, `cancel` and `pass`. It returns the next cursor, a `boardLine` announcer line (cursor square, "N targets", step, contest, pass, win) and, for a contest, a `FightRequest` plus the pending move without playing it (the caller plays it with `playMove` once the fight result is known). A step is played at once. `pass` is refused while a legal move exists. `run` is advanced in place by `playMove` and `passTurn`. Test `board-controller.test.ts` covers each case; with the contest guard reverted the "returns the fight without playing it" test fails (state changed: fights 1, 15 pieces).

Not built: the Phaser scene, key and pad event hookup, pushing lines into the announcer, the fight hand-over and calling `playMove` with the result.
