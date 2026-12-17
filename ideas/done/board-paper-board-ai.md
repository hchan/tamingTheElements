---
status: done
added: 2026-12-10
priority: low
---

# board-paper: pick moves with the board AI

Follow-up named in [archon-board-ai](../in-progress/archon-board-ai.md). `tools/sim/board-paper.ts` takes `--ai greedy|easy|normal|hard` (any position next to `[games]`; unknown value exits 2). Default `greedy` is the old in-file mover; the 2000-game default output was compared before and after and is identical. Other values call `chooseBoardMove` (imported from `src/core/board/board-ai.ts`) with a per-game `seedSfc32(gameSeed, 'board-paper-ai')` stream. Fights stay the weighted coin flip. Test: `tests/repo/board-paper-args.test.ts` (10 failures with the tool change reverted). Not a sim change.

`--ai normal` result is recorded in the Progress of [archon-board-layer](./archon-board-layer.md): the AI ends games by Nexus in about 5 rounds with almost no fights.
