---
status: done
priority: low
added: 2026-12-10
---

# Weather effects go live (weather-effects-golive-flip)

Goal: flip `WEATHER_EFFECTS_ENABLED` on and set `withWeather` in Arcade matches; SIM_VERSION 154; goldens and Arcade baselines re-recorded; Help "Changing sky" lesson names the effects.

Done (2026-12-10): `WEATHER_EFFECTS_ENABLED = true` (src/core/data/arcade.ts); `withWeather: true` in `arcadeSetup`, `demoMatch`, `tools/sim/run-match-sim.ts` (balance tournaments) and the Arcade goldens in `tools/gen/record-golden.ts`. SIM_VERSION 153 -> 154 with a stated Re-record reason (version.ts). `golden:record` and `golden:record --ruleset arcade` re-run; `balance:record` re-run for arcade 1v1, `--roster full` and `--team-size 2`.

Balance (measurement, balance:compare vs the old baselines after the flip): arcade 1v1 all 24 heroes 41.3-57.9% (max move ishimi +2.5pp); 2v2 max move 3.8pp (echo, brazgor), all under 5.0pp; stalemates 2 -> 2 and 0 -> 0. Verdict GO, no retune.

Note: rain burn trim needs `withOverTime`, which no game code sets, so in the real game only the wind drift is felt today.
