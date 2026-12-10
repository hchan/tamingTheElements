---
status: done
priority: low
added: 2026-12-08
---

# Weather view reads sim slice

Parent: dynamic-weather-during-match (phase 2).

Done: the ambient view prefers the sim weather block when it exists and keeps its own schedule as the fallback. `src/game/fx/ambient-weather.ts` gains `AmbientSim`, `ambientFromSim` (sim kind int to view state, blend clamped, unknown kind reads clear) and `sampleAmbient(stage, seed, tick, sim?)` (sim value wins, else `ambientAt`); `mountAmbientWeatherView` takes an optional 5th argument `sim?: () => AmbientSim | undefined` and samples through `sampleAmbient`. With no source (today, flag `withWeather` off) the output is identical, so nothing visible changes and no e2e or screenshot was needed. Tests in `ambient-weather.test.ts` and `ambient-weather-view-state.test.ts` (sim wins, fallback unchanged, reduced motion still snaps to the state weight); mutation proof: ignoring `sim` fails 3 tests.

Not wired yet: game reaches core only through `@core/index`, and `RenderView` has no weather accessor, so `arena-lazy-views.ts` passes no source. Go-live needs a one-line `RenderView.ambientWeather()` (src/core/sim/view.ts, over `ambientWeatherOf`) and then passing it from `arena-lazy-views.ts`; that belongs with the go-live slice.
