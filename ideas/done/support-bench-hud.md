---
status: done
added: 2026-11-28
priority: medium
---

# Support slice E: bench portrait support markers (view, no sim)

Bench portrait icons for heal (heart), boost (arrow) and cleanse (drop), shape-coded plus a number, reduced-motion static variant, reading the events the sim slices emit. Files in `src/game` only (team HUD). Can be built against fake events before the sim slices land.

Parent: [backline-support-abilities](../done/backline-support-abilities.md) (design and findings there).

## Progress (2026-11-29)

Shipped: pure model `src/game/hud/bench-support-markers.ts` (+ test): `BenchSupportEvent`, `benchMarkers()` (heart/arrow/drop shapes, number, static reduced-motion variant, aria label).
Remaining: the Phaser drawing on the bench chips in `hud-portraits.ts` (shared Hud files, one agent) and mapping the real sim events onto `BenchSupportEvent` once the sim slices land. Kept in brainstorm until then.

## Progress (2026-11-29, mapping)

Shipped: pure adapter `src/game/hud/bench-support-events.ts` (+ test): `toBenchSupportEvents(raw)` maps `RawBenchSupport {tick, team, benchSlot, effect, value}` to `BenchSupportEvent`, dropping unknown effects, bad slots and empty amounts. The sim emits no bench support events yet (only generic `cleanse` 75 and `patchHeal` 65 in `src/core/sim/events.ts`, no bench slot), so `RawBenchSupport` is the assumed shape; adjust it and `RAW_EFFECTS` when the sim slices land. Still remaining: the Phaser drawing in `hud-portraits.ts`.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- Closed 2026-12-22 (not built, see Outcome) slice: mapping real sim events onto BenchSupportEvent once the sim slices land.

## Remaining

Open: Phaser drawing on the bench chips in hud-portraits.ts, wiring the event mapper into the Arena loop (needs a bench-slot resolver), boost and cleanse markers (see done/support-bench-hud-slice.md and done/support-bench-hud-wiring-slice.md), real-game screenshot.

## Closed 2026-12-10

Closed 2026-12-10: all slices shipped on main. Drawing and numbers: `HudPortraits.benchMarkers` in src/game/hud/hud-portraits.ts (tests hud-portraits-support.test.ts, bench-marker-shapes.test.ts); heal, boost and cleanse markers via [wiring](../done/support-bench-hud-wiring-slice.md) and [events](../done/support-bench-hud-events-slice.md); sim-driven real-game screenshot via [e2e slice](../done/support-bench-hud-e2e-slice.md) (tests/e2e/bench-support-real-sim.spec.ts, PC run passed). No leftover.

## Outcome

Shipped: closed 2026-12-10, merge 2f631694c.
