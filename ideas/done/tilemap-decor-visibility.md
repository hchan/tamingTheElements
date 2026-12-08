---
status: done
added: 2026-12-02
---

# Tilemap decor visible in real game

## Problem

The 24 natural decor props (paintDecorAtlas) covered about 4% of cells and the air stage drew them at its 0.45 detail alpha, so they were nearly invisible in real-game shots.

## Proposed fix

Done (view only): DECOR_PERCENT 4 to 10 (deterministic decorGrid), separate DECOR_ALPHA / decorAlpha (1,1,1,0.8) used by terrain-floor.ts instead of tileDetailAlpha. The decor layer already starts below the wall band; no fighter footing line exists in the grid so none was excluded.

## Test

terrain-tiles.test.ts pins the 8-12% band over 10 seeds per stage and decorAlpha >= tileDetailAlpha. Real-game shots: arcade-floor-contrast-shots idle-*.png.
