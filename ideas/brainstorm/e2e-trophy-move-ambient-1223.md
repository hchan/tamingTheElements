---
status: idea
priority: high
added: 2026-12-23
---

# Move ambient-weather and ambient-overlays e2e checks to unit tests

## Problem

tests/e2e/ambient-weather.spec.ts (149 s), ambient-overlays.spec.ts (89 s) and ambient-overlays-stages.spec.ts (10 s) check logic (blend weights, overlay state switching, cast duck, lightning gate, reduced motion) through a browser. Testing Trophy: e2e keeps journeys and wiring only.

## Proposed fix

Map every assertion to a unit test; add src/game/fx/ambient-weather-wiring.test.ts (both views on one fake scene) for the gaps.

## Test

src/game/fx/ambient-weather-wiring.test.ts.

Progress: claimed 2026-12-23, reading specs and existing tests.
