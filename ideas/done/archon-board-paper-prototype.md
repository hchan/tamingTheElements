---
status: done
added: 2026-11-28
sim: no | size: small | blocked-by: none
---

# Strategic board: paper prototype

Split from archon-bits. Before any code for archon-board-layer, write a rules sheet in FUN-DESIGN: board size, piece roster from
the 24 heroes, move and contest rules, how a contested square picks the arena stage (2.15), and win condition. Simulate a few games
by hand or with a throwaway script under tools/. Output: go or no-go for archon-board-layer and archon-board-ai.

## Shipped

2026-11-28: rules sheet and verdict (GO, cap cut to 40 rounds) in docs/FUN-DESIGN.md section 2.30; throwaway script `tools/sim/board-paper.ts` (2000 games: first mover 52.5%, 18.7% hit the round cap, 9.0 fights/game, element fight win rates 44.5 to 53.2%).
