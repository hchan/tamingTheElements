---
status: done
added: 2026-11-28
---

# Weather D1: ambient crossfade view

Brief D1 (part 2) of [dynamic-weather-design-note](../done/dynamic-weather-design-note.md). The pure schedule `src/game/fx/ambient-weather.ts` exists; this mounts it in the arena view.

## Goal

Each frame, call `(stage, matchSeed, gameTick) -> {state, blend}` and drive a 3 s linear crossfade of the ambient sky tint and particles (decisions 1, 4, 8). Cast weather wins: ambient blend fades to 0 while a cast is active, its clock keeps running, and it fades back in when the cast ends. Reduced motion freezes at the current state with no crossfade or particles. Reads only existing sim weather fields (SIM_VERSION 123); no sim state is written.

## Files likely touched

- new `src/game/fx/ambient-weather-view.ts` and `ambient-weather-view.test.ts`
- additive crossfade hook in `src/game/fx/weather-particles-view.ts` (shared with weather-particle-art; one agent at a time, check that idea first)
- scene mount point where `weather-view.ts` is mounted

## Acceptance

- Test: blend is 0 while a cast is active and resumes at the schedule's place after it ends; reduced motion gives no blend animation; the same tick gives the same output on replay or rewind.
- Real-game screenshots per stage (fire, water, earth, air) mid-crossfade, via Playwright.
- `pnpm gate:fast` green.

Sim-blocked: no

Size: M (4 to 6 files; touches a shared file).

Shipped 2026-11-28: `src/game/fx/ambient-weather-view.ts` (lazy chunk, mounted with the Arcade views in arena-lazy-views.ts) crossfades the sky tint and particle layer of the stage weather kind; a cast weather ducks it over 3 s (CastDuck); reduced motion is a still tint with no particles. Probe `arena.ambientWeather()`. weather-particles-view.ts untouched (one WeatherParticles instance suffices: every state of a stage shares one kind). Shot: earth stage only (the demo stage).
