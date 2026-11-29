---
status: idea
added: 2026-11-28
---

# Support slice E: bench portrait support markers (view, no sim)

Bench portrait icons for heal (heart), boost (arrow) and cleanse (drop), shape-coded plus a number, reduced-motion static variant, reading the events the sim slices emit. Files in `src/game` only (team HUD). Can be built against fake events before the sim slices land.

Parent: [backline-support-abilities](backline-support-abilities.md) (design and findings there).

## Progress (2026-11-29)

Shipped: pure model `src/game/hud/bench-support-markers.ts` (+ test): `BenchSupportEvent`, `benchMarkers()` (heart/arrow/drop shapes, number, static reduced-motion variant, aria label).
Remaining: the Phaser drawing on the bench chips in `hud-portraits.ts` (shared Hud files, one agent) and mapping the real sim events onto `BenchSupportEvent` once the sim slices land. Kept in brainstorm until then.
