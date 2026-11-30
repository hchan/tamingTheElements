---
status: done
added: 2026-11-29
---

# Bench support HUD: map sim events and draw the markers in Phaser

sim: no | size: small | blocked-by: the backline support sim slices (events must exist before the mapping is real)

Follow-up of [support-bench-hud](../brainstorm/support-bench-hud.md), which holds the design and the shipped pure model (`src/game/hud/bench-support-markers.ts`). Not duplicated here; the two remaining slices are:

- Map the real sim support events (heal, boost, cleanse) onto `BenchSupportEvent`.
- Draw the markers on the bench chips in `hud-portraits.ts` (shared Hud file, one agent at a time), with the reduced-motion static variant.

Parent design: [backline-support-abilities](../brainstorm/backline-support-abilities.md).

## Done (2026-11-29)

Shipped: `src/game/hud/bench-marker-shapes.ts` (pure glyph layout, tested) and `HudPortraits.benchMarkers` plus `drawMarkers` in `hud-portraits.ts` (draws the shapes on bench chips and portrait-row bench pictures; reduced motion comes from the model's static alpha/scale). The adapter `bench-support-events.ts` already existed. Not done, tracked in [bench-support-hud-feed](../brainstorm/bench-support-hud-feed.md): the sim still emits no bench support events, so nothing fills `benchMarkers` yet, and the number beside each glyph is not drawn.
