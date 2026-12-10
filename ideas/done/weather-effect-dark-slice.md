---
status: done
priority: low
added: 2026-12-08
---

# Weather effect dark slice

Parent: ideas/brainstorm/dynamic-weather-during-match.md. Goal: one small gameplay effect read from the sim weather kind, behind `WEATHER_EFFECTS_ENABLED` (src/core/data/arcade.ts, default false).

Done: while the ambient kind is rain, `overTimeSystem` (systems/arcade/over-time.ts) shortens every burning status by one tick on each tick divisible by `WEATHER_RAIN_BURN_TRIM_EVERY` (25). Integer only; the block is empty without `withWeather`, so nothing changes there. Flag off: nothing reads the weather, no SIM_VERSION bump, goldens and baselines +0.0pp. Test: weather-effect.test.ts (flag on in rain only, other kinds and venom unchanged, flag off unchanged; breaking the kind check fails it).

Remaining: further effects, Help update, go-live (flag on, SIM bump, re-record).
