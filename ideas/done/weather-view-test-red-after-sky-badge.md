---
status: done
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# src/game/fx/weather-view.test.ts red on main after the SKY badge (20e796a68)

`pnpm test` on main ca276d56f fails two tests in `src/game/fx/weather-view.test.ts`: "makes two Arena Graphics and, in the Hud, two Graphics and three Texts on the first frame" (got 4 extra Hud children: the SKY ambient badge adds objects) and "hides the badge, chip and called line while the high super band is up" (expected `[]`, got `[1, 1]`: the new badge is not hidden by the super band). Either update the expected object counts and hide the SKY badge under the super band, or fix the view. This blocks `gate:commit` for every WP.

Shipped: fixed by c87c5d01d (weather-view-test-red); duplicate filing closed.
