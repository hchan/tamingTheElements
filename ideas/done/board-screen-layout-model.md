---
status: done
added: 2026-12-10
sim: no | size: S
priority: low
---

# Archon board, slice D: screen layout model

Layout part of slice D of [archon-board-layer](../brainstorm/archon-board-layer.md), per [docs/design/archon-board.md](../../docs/design/archon-board.md).

Done: `src/game/app/board-layout.ts` (pure `layoutBoard(width, height, cursor?, margin?)`: 81 row-major cells with whole-pixel rectangles, five nested band rings outer to centre each with a word label (Earth, Water, Air, Fire, Nexus) so colour is never the only cue, `cursor` flag on the cursor cell and `target` flag on the selected piece's move squares from `board-cursor.ts`; `cellRect`, `bandLabel`) and `board-layout.test.ts` (cell count and bands, unique in-board rectangles, labels, one cursor cell, targets, determinism). Nothing reachable by players.

Not built: the Phaser scene that draws it, key and pad wiring, announcer wiring, piece placement on cells.
