---
status: idea
added: 2026-11-12
sim: no (new layer above the fight sim, design first) | size: big | blocked-by: none (design approved by the owner, docs/design/archon-board.md)
priority: medium
---

# A strategic board between fights

Source of the idea: Archon II. Concentric element bands (Fire, Air, Water, Earth) plus Void. Moving a piece onto an enemy starts a fight in an arena of that terrain. Could be a new mode behind the same Play menu entry (no mode words). Large; design first.

## Progress

2026-11-30: design doc written, [docs/design/archon-board.md](../../docs/design/archon-board.md) (bands, Nexus, move-to-fight, band to stage mapping, World Tour and Versus placement, keyboard and pad input, sim/view split, power points, slices A to I). Idea stays in brainstorm: next is slice A (pure board model).

2026-12-10: slice A built, [archon-board-model-slice-a](../done/archon-board-model-slice-a.md) (`src/core/board/board.ts`, pure model, not exported yet). Next: slice B (tools runner on the model) and slice C (app state, index export).
