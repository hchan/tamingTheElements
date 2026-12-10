---
status: done
priority: low
added: 2026-12-08
---

# Weather RenderView accessor slice

Parent: dynamic-weather-during-match (phase 2).

Done: `RenderView.ambientWeather()` (src/core/sim/view.ts, over `ambientWeatherOf`) returns `{stage, kind, prev, blend}` from one reused object (no allocation) and undefined while the weather block is empty (flag `withWeather` off, Classic). `arena-lazy-views.ts` passes `() => view.ambientWeather()` as the fifth argument of `mountAmbientWeatherView`, so default play is unchanged. No SIM bump, goldens and baselines +0.0pp. Tests: view.test.ts (empty gives undefined, flag on gives the block, same object reused) and ambient-weather-view-state.test.ts (accessor value wins, undefined falls back); mutation proof: dropping the empty-block guard fails the view test. src/core/index.ts untouched.
