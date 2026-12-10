---
status: done
added: 2026-12-10
sim: no (pure model, no fight sim state, goldens or baselines) | size: S
priority: medium
---

# Archon board, slice A: pure board model

Slice A of [archon-board-layer](../brainstorm/archon-board-layer.md), per [docs/design/archon-board.md](../../docs/design/archon-board.md) and FUN-DESIGN 2.30.

Done: `src/core/board/board.ts` (grid, element bands, draft, reach, legal moves, contest outcome, heal, wipe-out, Nexus hold, 40-round cap; seeded
through `src/core/rng` only) and `src/core/board/board.test.ts` (legal moves, reach, wipe-out, Nexus hold, cap, seeded playouts never illegal,
same seed same game). Row added to `docs/REPO-MAP.md`. Not exported from `src/core/index.ts`: slice C does that.
