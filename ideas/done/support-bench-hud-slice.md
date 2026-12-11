---
status: done
priority: low
added: 2026-12-08
---

# Support bench HUD slice: map real sim events onto bench markers

Pure mapper from sim events (otPulse heal, cleanse with a target, tagIn boost) to `RawBenchSupport`, view only, no src/core changes.

Shipped: `src/game/hud/bench-support-sim-events.ts` (+ test), mapping real sim events (`otPulse` heal:1, `cleanse` with `target`, `tagIn` with `target` and `boost`) to `RawBenchSupport` through a bench-slot resolver. The sim today has no `target` on `cleanse`, and `tagIn.boost` is a 0/1 flag on the entering hero (no target, no percent), so those forms map to nothing yet; the heal form works now.

## Remaining

- Boost marker: `tagIn.boost` is consumed by the hero entering, who is no longer on the bench; a marker needs the arm moment (partner support cast) or a view-side "boost armed" state. Cleanse needs a target on the event.
- Wire the mapper into the Arena event loop (needs an entity-id to bench-slot resolver from the RenderView) and call `BenchSupportFeed.push`.
- Real-game screenshot via the PC e2e route.
