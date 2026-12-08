---
status: done
added: 2026-12-02
---

# Weather band tracks zoom; ambient overlays follow camera

## Problem

The weather band did not track camera zoom and ambient overlays did not follow the pan camera (inferred from the fix).

## Proposed fix

src/game/fx/weather-particles-view.ts tracks zoom; src/game/fx/ambient-overlays-view.ts follows the pan camera.

## Test

Extended src/game/fx/weather-particles-view.test.ts and ambient-overlays-view.test.ts.
