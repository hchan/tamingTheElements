---
status: done
added: 2026-11-28
---

# Terrain chip element icon

Follow-up slice of terrain-chip-placement (ideas/brainstorm/terrain-chip-placement.md; its earlier merge only recorded findings, and no ideas/done copy existed when this was filed).

The floor chip has no element icon; only the buff badge draws one (`icon()` in `terrain-chip-icons.ts`). Draw it at the left of the chip plate, grow the plate width and its avoidance box to fit, and move the chip-height rule into a pure tested function (`chipLayout` in `terrain-fx.ts`).

- Files: `src/game/fx/terrain-view.ts`, `terrain-fx.ts`, `terrain-fx.test.ts`.
- Acceptance: unit test, eslint, typecheck; `tests/e2e/terrain-chips-water.spec.ts` via the router; a 1280x720 real-game screenshot.

Shipped: 2026-11-28, `chipLayout` (terrain-fx.ts) plus the icon draw in `drawLabels` (terrain-view.ts); water chips spec green on the PC; screenshot `.scratch/chip-icon/water-chips-far.png`.
