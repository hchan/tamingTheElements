---
status: done
priority: low
added: 2026-12-08
---

# Support bench HUD wiring slice

Goal: feed simEventsToBenchSupport into the Arena tick pipeline and BenchSupportFeed.push, with a RenderView bench-slot resolver.

Shipped: `src/game/hud/bench-support-wiring.ts` (`benchSlotResolver(view)` numbering each team's bench like `collectSide`, and `feedBenchSupport`), called as the last step of `TickPipeline.consume` with an Arena-owned `BenchSupportFeed` (Arcade only) passed to the Hud through `HudData.benchSupport`; `HudPortraits` now reads the feed (the `__TTE__.benchSupport` hook clears and pushes into it). View only, no src/core change.

## Remaining

- Real-game screenshot of sim-driven (not hook-driven) markers: the existing spec still drives the hook; the sim only emits partner-heal otPulse and cleanse with target, so a scripted sim scenario is owed.
- Resolver reads bench state after the tick step; a heal landing in the same tick as a swap could resolve to the new slot.
