---
status: done
priority: low
added: 2026-12-08
---

# Support bench HUD swap-tick slice

Goal: a heal/cleanse/boost event in the same tick as a tag swap resolved to the wrong bench slot because the resolver read bench state after the step.

Shipped: `BenchSupportStep` in `src/game/hud/bench-support-wiring.ts` keeps the bench order from the previous tick (the state before this tick's step) and resolves events against it; `TickPipeline` owns one. Test in `bench-support-wiring.test.ts` fails without it (mutation checked). View only, no src/core change.

## Remaining

- Real-game screenshot of sim-driven (not hook-driven) bench markers: the existing spec drives the `__TTE__.benchSupport` hook; the sim only emits partner-heal otPulse and cleanse with target, so a scripted sim scenario is owed. Not run here (no PC e2e route used).
- After a replay seek the first tick resolves against the pre-seek order (one tick, cosmetic).
