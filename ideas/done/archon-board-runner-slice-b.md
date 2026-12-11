---
status: done
added: 2026-12-10
sim: no (tools and tests only) | size: S
priority: medium
---

# Archon board, slice B: paper runner on the model

Slice B of [archon-board-layer](../brainstorm/archon-board-layer.md), per [docs/design/archon-board.md](../../docs/design/archon-board.md).

Done: `tools/sim/board-paper.ts` drops its own roster, grid and rules and plays through `src/core/board/board.ts` (`newBoard`, `legalMoves`,
`applyMove`, `passTurn`, 40-round cap); it keeps its own LCG, `winProb` and greedy mover, and `parseBoardPaperArgs`. `tests/repo/board-paper-roster.test.ts`
now checks `BOARD_ROSTER` against `CHARACTERS`. Results (2000 games): first mover 50.7%, wipe 38.3% / Nexus 42.5% / cap 19.3%, within noise of the
paper prototype. Next: slice C (app state, index export).
