---
status: done
added: 2026-12-02
sim: no
size: S
---

# Tilemap decor props readable at game scale

## Problem

The per-stage decoration layer (`DECOR_KINDS` = 6 props per stage, painted on a runtime canvas atlas in `src/game/fx/terrain-tiles.ts`, placed by `decorGrid` at `DECOR_PERCENT` = 10) is a 32 px design-grid tile. At the arena's game scale the props are small and low contrast against the floor, so players do not recognise them as rocks, plants or similar natural props. Air stage props were already hidden at alpha 0.45; `DECOR_ALPHA` and `PROP_SCALE` (1.3) were raised once, but nobody has measured readability since.

## Proposed fix

First measure: take real-game screenshots of each of the four stages at the default zoom and note which of the 6 props per stage cannot be named. Then adjust only view constants and the painter in `terrain-tiles.ts` (`PROP_SCALE`, `DECOR_ALPHA`, `DECOR_EDGE`, the `paintDecor` shapes and shade/light contrast). Keep placement (`decorGrid`, `DECOR_PERCENT`, keep-out) unchanged so the layout stays point-symmetric and no sim state is touched.

## Test

Existing `src/game/fx/terrain-tiles.test.ts` keeps pinning the pure grid (determinism, symmetry, keep-out). Add a pin for any changed constant, plus before/after real-game screenshots per stage as the visual check.
Decor props (6 kinds per element stage, painted at runtime by `paintDecorAtlas` in `src/game/fx/terrain-tiles.ts`,
layer built in `terrain-floor.ts`) were judged too small and low-contrast at game scale. Fixes already on main:
`f86162edb` (10 % density, own `DECOR_ALPHA`), `66e178daa` (props at 1.3x with dark ink outlines, air no longer faded),
`f3bc1c8a8` (keep-out margin, earth thinning, natural air props, water pad shadow). `decor-props-reshoot-after-noise-fix`
(done) judged all four stages readable after the noise-alpha fix. This stub's TODO is therefore a duplicate; what is
left is only a fresh art-director look at the current shots.
No code change unless the art director rejects a stage in the current shots (`arcade-{fire,water,earth,air}.png` from
`tests/e2e/arcade-stage-floors.spec.ts`). If so, tune the per-kind scale or ink in `paintDecorAtlas` and the
`DECOR_ALPHA` entry for that stage only.
`src/game/fx/terrain-tiles.test.ts` already pins scale, outline and alpha parameters; extend it with any tuned value.
