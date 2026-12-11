---
status: done
added: 2026-12-10
sim: no (app state and an index export only) | size: S
priority: medium
---

# Archon board, slice C: app state and index export

Slice C of [archon-board-layer](../brainstorm/archon-board-layer.md), per [docs/design/archon-board.md](../../docs/design/archon-board.md).

Done: `export * from './board/board'` in `src/core/index.ts`; `src/game/app/board-run.ts` (`BoardRun`, `newBoardRun`, save key `tte.board.v1`, `saveBoardRun`/`loadBoardRun`/`clearBoardRun`, `fightFor` for the stage band, hero ids and integer match seed, `playMove` reading the fight result back into board health and passing a stuck mover) and `board-run.test.ts`. Nothing reachable by players; no sim change.

Not built: the DOM reload test from the design table (no screen exists until slice D); the real start-match wiring belongs to slice E.
