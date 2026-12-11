---
status: done
priority: low
added: 2026-12-08
---

# Weather effect wind dark slice

Parent: ideas/brainstorm/dynamic-weather-during-match.md. Goal: a second small effect behind `WEATHER_EFFECTS_ENABLED` (src/core/data/arcade.ts, default false).

Choice: wind IS an ambient kind (`AmbientKind.wind`) but has no direction, so the direction is the match-seed parity (even: +x, odd: -x). While the kind is wind, `stepAmbientWeather` (systems/arcade/ambient-weather-step.ts) moves every live projectile one pixel sideways on each tick divisible by `WEATHER_WIND_DRIFT_EVERY` (5). Integer only, no RNG; projectile.ts untouched. The block is empty without `withWeather`, so nothing changes there. Flag off: nothing reads the weather, no SIM_VERSION bump, goldens and baselines +0.0pp (`balance:compare --ruleset arcade --roster full` result in the report). Test: weather-wind.test.ts (on in wind only, drift tick only, both directions, flag off unchanged; breaking the kind check fails it).

Remaining: further effects, Help update, go-live (flag on, SIM bump, re-record).
