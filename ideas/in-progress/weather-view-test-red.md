---
status: in-progress
added: 2026-11-28
---
# weather-view tests red on main

Two tests in src/game/fx/weather-view.test.ts failed on clean main. Cause: commit 1a69da69a (weather-d5-badge-wiring) made the weather view create two more Hud objects on the first frame (the ambient sky badge Graphics and its Text, created before the bar and chip), but the tests still expected the old five-object list and checked the alpha of every Hud object, so the idle sky pair (alpha 1, never drawn) broke the "hidden under the super band" check. The code is right (an idle empty Graphics and Text draw nothing); the tests now expect seven objects and skip the sky pair in the band-overlap check.

Shipped: weather-view.test.ts updated; also fixed the stale ideas path in tools/ci/e2e-hold-front.ts.
