---
status: done
added: 2026-12-08
---

# Split paintDecor in terrain-tiles.ts into a helper factory and a per-cell table

`paintDecor` was about 121 lines (helper closures plus a 24-case switch). Split into `makeDecorKit` (shape helpers) and
`DECOR_DRAWS` (one draw function per atlas cell) in `src/game/fx/terrain-decor-draws.ts`, output identical, pinned by
`src/game/fx/terrain-tiles-decor.test.ts` (per-cell draw-call fingerprints recorded before the refactor).
