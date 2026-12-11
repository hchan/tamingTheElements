---
status: done
added: 2026-12-10
---

# Power points turn-start perks

Slice of [archon-power-points](../brainstorm/archon-power-points.md): `applyTurnStartPerks(points, pieces, side)` in `src/core/board/power-points.ts`.

For each point the side holds (`heldPoints`): water and earth heal the piece on it by `HEAL_PERCENT` of `hero.maxHealth` (integer floor, capped at max, mutates `hp`); fire and air add +1 reach each. Returns the reach total. Fallen pieces get nothing. Tests in `power-points.test.ts` (failed with `applyTurnStartPerks is not a function` before the change). `board.ts` untouched, no sim change.

Left open: calling it at the start of a turn in the board flow, using the reach bonus in move generation, UI.
