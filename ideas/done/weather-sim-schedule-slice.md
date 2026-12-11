---
status: done
priority: low
added: 2026-12-08
---

# Weather sim schedule slice (dark)

Parent: dynamic-weather-during-match (phase 2, D3).

Done: `withWeather` flag (last, bit 1024, default off everywhere), `SimState.weather` Int32Array block (`WeatherA`: stage, kind, prev, blend; length 0 unless Arcade and the flag, so no hash or golden change), `stepAmbientWeather` at the end of the `traps` slot (`systems/arcade/ambient-weather-step.ts`) rewriting it each tick from stage, match seed and game tick via the allocation-free `ambientInto`, read helper `ambientWeatherOf`. No gameplay effect, so combat is identical on or off. No SIM_VERSION bump: goldens unchanged, balance:compare +0.0pp. Tests: `ambient-weather-step.test.ts`, `flags.test.ts`, existing core parity and goldens.

Remaining: D4 effects (AMBIENT_EFFECTS), view reading the sim value (view schedule left as is), Help/guide update, go-live SIM_VERSION bump.
