---
status: idea
added: 2026-11-16
sim: phase 1 no (render-only), phase 2 yes (gameplay effects) | size: medium (phase 1), large (phase 2) | blocked-by: none for phase 1
priority: medium
---

# Dynamic weather that changes during a match

Goal: weather that changes mid-match per element arena: rain, storm, snow, sandstorm, fog, heat haze, wind, lightning, with smooth transitions between them. Phase 1 is visual only (render-only particles, overlays and shaders). Phase 2 adds gameplay effects, for example rain boosts water, wind pushes air projectiles.

Why: weather is currently a fixed per-arena layer; changing weather adds drama and a reason to read the arena. See [weather-particle-art](../done/weather-particle-art.md) (the static art layers this builds on), [stage-selection-hazards](../done/stage-selection-hazards.md), [abilities-weather-elements-guide-screen](../done/abilities-weather-elements-guide-screen.md).

- Size: M for visuals, L with gameplay.
- Dependencies: phase 1 needs none beyond the weather art. Phase 2 are sim changes: weather schedule from a seeded sfc32 stream and the tick (no Math.random or Date), SIM_VERSION bump, golden and balance re-record with a stated reason, one sim agent at a time. Owner design OK for weather effects is pre-approved. Help and the guide screen must be updated.
- GPU-suitable: no for particles and shaders; optional for texture stills.
- Owner-gated: no (design pre-approved); art look should still be checked with real-game screenshots.

## Design settled (2026-11-27)

Open questions are decided in [dynamic-weather-design-note](../done/dynamic-weather-design-note.md): cast weather overrides ambient while active, per-stage states, 3 s crossfade, seeded schedule (view-only first, then sim), reduced-motion and flash-gate rules, and file ownership versus [weather-particle-art](../done/weather-particle-art.md). Status is planned; build briefs D1 to D5.

## Earlier plan (superseded by the trimmed Remaining below) (2026-12-08)
Goal: phase 2 only (gameplay effects). All phase 1 view work (D1 schedule and crossfade, D1 view hook, D2 overlays, D5 SKY badge and Help text, haze screenshots) is on main; see Shipped, and the earlier "D1 part 2, D2, D5 next" plan is superseded.
Next step: sim weather schedule from a seeded sfc32 stream and the tick (no Math.random or Date) in src/core, with weather gameplay effects (D3, D4); SIM_VERSION bump; golden and balance re-record with a stated reason; Help and guide screen update.
Files: src/core (sim data), src/game/fx/ambient-weather.ts (view schedule to align with the sim one), src/ui/screens/help-guide.ts. Size L. Sim-blocked: yes (one sim agent at a time, no sim brief while the night is NOT PUSHED). Shared files: none.

## Shipped
- 2026-11-28 (weather-particles-view hook): already wired; `createWeatherParticles` is called by weather-view.ts and ambient-weather-view.ts. Pinned by new tests in weather-particles-view.test.ts (set/no-op/clear, reduced motion makes none, fade and freeze reach every emitter). Remaining: none for haze (viewed 2026-11-29).
- 2026-11-28 (D5 Help text): Help lesson "Changing sky" (src/ui/screens/help-guide.ts) says weather changes during a fight and to watch the SKY badge. Test in help-guide.test.ts. Remaining: overlays, badge, sim phase 2.
- 2026-11-28 (D1 schedule tests): ambient-weather.test.ts now also pins spell length bounds, blend monotonic within a spell, negative ticks. Remaining view work: weather-particles-view hook, D2 overlays, SKY badge; sim phase 2 and haze screenshot still open.
- 2026-11-29 (weather-d5 audit): all D1, D2 and D5 view work is on main: schedule and crossfade (ambient-weather*.ts), overlays (ambient-overlays*.ts, d19ee92ea, 17bdb70f7), SKY badge (weather-view.ts, tests/e2e/weather-d5-badge.spec.ts), Help "Changing sky" (help-guide.ts, weather-d5-help.spec.ts), haze element-stage screenshots (47b3d110f). Unit tests in src/game/fx green. Remaining: sim phase 2 only (D3, D4: seeded schedule in src/core, SIM_VERSION bump, goldens). Stays in brainstorm for that.
- 2026-11-29 (haze screenshots viewed): `pnpm e2e -- tests/e2e/ambient-overlays-stages.spec.ts tests/e2e/weather-particles.spec.ts` through the router, run 1 `e2e ran on: PC (job 20261130-031222-short-52a3b5, short lane) -> exit 0`, 6 passed, but with no SHOT_DIR so no PNGs. Run 2 with `SHOT_DIR` got PC exit 95 (busy) and the router fell back to Mac (not forced): 5 passed, the fire-stage spec failed in 4 s at the terrain check (stage stayed earth, backdrop earth, expected fire; passed on the PC run, so a flake under Mac load 65 to re-check, not a haze fault). Viewed water, earth and air `ambient-stage-*-heatHaze.png` plus `weather-art-sun.png` (SwiftShader WebGL): the haze draws without error and without banding or seams, as a soft warm or cool wash with faint streaks over the floor, HUD and hero sprites stay sharp. It is subtle, no strong blur is visible; on water and air the shot also carries the live RAIN or GALE sky, so haze there is hard to tell from the base weather. Fire-stage haze shot not seen (not saved in run 2). No visual defect, nothing new filed. Sim phase 2 (D3, D4) stays open.

- OPEN slice (superseded 2026-12-08: D2 overlays and SKY badge shipped, see the 2026-11-29 audit above and Remaining): sim phase 2 (weather schedule, SIM_VERSION bump, golden re-record) not started; the merge only shipped the Help lesson.

- 2026-12-01 (phase 1 re-audit, builder dynamic-weather-during-match): no code change needed. `ambientAt` (src/game/fx/ambient-weather.ts) already gives each element stage 2+ states with a 150-tick crossfade from the tick and seed only; `ambient-weather.test.ts` and `ambient-weather-view.test.ts` pass (15 tests). Phase 1 is complete on main. Follow-up: a real-game screenshot of the fire stage with haze is still unseen (no e2e tonight, PC runs the nightly). Phase 2 (sim) stays open here.

- 2026-12-09 (dynamic-weather-phase1-slice, sim slice 1): `src/core/sim/systems/arcade/ambient-weather.ts` is the pure integer twin of the view schedule (`ambientAt(stage 1..4, seed, tick)`), not wired into the tick, no state, no flag yet, so no hash, golden or SIM_VERSION moved. `tests/repo/ambient-weather-core-parity.test.ts` pins it to the view schedule.

## Earlier plan (superseded by the trimmed Remaining below) (sim, 2026-12-09)
- D3 wiring: state block ints (ambient kind, until, gen) after HAZARD, rule flag (Arcade only, off by default), tick system calling `ambientAt`, snapshot/hash inclusion, SIM_VERSION bump above 140 and golden re-record with reason when the flag turns on.
- Seed source: pick the match-seed word the sim already has; view then reads the sim value and deletes `src/game/fx/ambient-weather.ts`.
- D4 (table done, see log below): balance compare at go-live, Help/guide update, event kind plus docs/ARCHITECTURE.md range if an event is added (none yet).

- 2026-12-10 (weather-sim-schedule-slice, sim slice 2): schedule built dark. Flag `withWeather` (bit 1024, off everywhere), `SimState.weather` block rewritten each tick by `stepAmbientWeather`, read helper `ambientWeatherOf`; no gameplay effect, no SIM_VERSION bump, goldens and balance +0.0pp. Remaining: D4 effects table and balance, view reads the sim value (view schedule `src/game/fx/ambient-weather.ts` not touched), Help/guide update, go-live bump.
- 2026-12-10 (weather-view-reads-sim-slice): view side done, see ideas/done/weather-view-reads-sim-slice.md: `mountAmbientWeatherView` takes an optional sim source and prefers it (`sampleAmbient`), own schedule stays the fallback; nothing visible changes today. Remaining: D4 effects table and balance, Help/guide update, go-live bump.
- 2026-12-10 (weather-renderview-accessor-slice): `RenderView.ambientWeather()` added and passed from arena-lazy-views.ts, see ideas/done/weather-renderview-accessor-slice.md; dark while `withWeather` is off. Remaining: D4 effects table and balance, Help/guide update, go-live bump.
- 2026-12-10 (weather-effect-dark-slice): first dark effect, see ideas/done/weather-effect-dark-slice.md: with `WEATHER_EFFECTS_ENABLED` (data/arcade.ts, default false) rain trims burning by one tick every 25 ticks (over-time.ts); off = no change, no SIM_VERSION bump. Remaining: further effects, Help update, go-live bump.
- 2026-12-10 (weather-effect-wind-dark-slice): second dark effect, see ideas/done/weather-effect-wind-dark-slice.md: with `WEATHER_EFFECTS_ENABLED` wind (gale) drifts every live projectile one pixel sideways every 5 ticks (`stepAmbientWeather`, ambient-weather-step.ts); off = no change, no SIM_VERSION bump. Remaining: further effects, Help update, go-live bump.
- 2026-12-10 (weather-d4-effects-table-slice): `AMBIENT_EFFECTS` table done dark, see ideas/done/weather-d4-effects-table-slice.md (src/core/data/ambient-effects.ts; rain and wind effects read it, cast row replaces ambient via `weatherEffectRow`); flag off unchanged, no SIM bump. Remaining: more effect rows, Help/guide update, go-live bump.
- 2026-12-10 (weather-effects-golive-measure-slice, measurement): flag on, arcade 1v1 all 24 heroes 41.3-57.9% (max move ishimi +2.5pp), 2v2 max move 3.8pp (echo, brazgor): balance GO, flag default stays off, no retune. See ideas/done/weather-effects-golive-measure-slice.md. Remaining: Help/guide update, go-live bump + golden re-record.

## Remaining (trimmed 2026-12-10)

Shipped: all phase 1 view work, the sim schedule (`withWeather`, dark), view reads sim, `RenderView.ambientWeather()`, the `AMBIENT_EFFECTS` table with rain and wind effects behind `WEATHER_EFFECTS_ENABLED` (174c34900), and the go-live balance measurement (GO). Left, go-live flip work only: more effect rows if wanted, Help/guide update, SIM_VERSION bump plus golden re-record with reason when the flag turns on, then delete the view fallback schedule `src/game/fx/ambient-weather.ts`.
