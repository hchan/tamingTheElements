---
status: done
added: 2026-12-10
sim: no | size: S
priority: low
---

# Archon board, slice D: draw list

Draw part of slice D of [archon-board-layer](../brainstorm/archon-board-layer.md), per [docs/design/archon-board.md](../../docs/design/archon-board.md).

Done: `src/game/app/board-draw.ts` (pure `boardDrawList(layout, state)`: band fills outer to centre with word labels, 81 cell rects, one label per living piece (`hero hp`), target marks, and the cursor mark last, all in element colours; no Phaser) and `board-draw.test.ts` (81 cells, bands first and cursor last, one label per piece, void band labelled Nexus). Checked once with the cursor mark moved to the front: the "cursor mark last" test failed (`expected 'cursor' to be 'band'`).

Not built: the Phaser scene that loops over the list, key and pad wiring, piece art, final palette (colours here are placeholders).
