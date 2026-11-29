---
status: idea
added: 2026-11-16
sim: phase 1 no (render-only), phase 2 yes (gameplay effects) | size: medium (phase 1), large (phase 2) | blocked-by: none for phase 1
---

# Dynamic weather that changes during a match

Goal: weather that changes mid-match per element arena: rain, storm, snow, sandstorm, fog, heat haze, wind, lightning, with smooth transitions between them. Phase 1 is visual only (render-only particles, overlays and shaders). Phase 2 adds gameplay effects, for example rain boosts water, wind pushes air projectiles.

Why: weather is currently a fixed per-arena layer; changing weather adds drama and a reason to read the arena. See [weather-particle-art](../brainstorm/weather-particle-art.md) (the static art layers this builds on), [stage-selection-hazards](../done/stage-selection-hazards.md), [abilities-weather-elements-guide-screen](../done/abilities-weather-elements-guide-screen.md).

- Size: M for visuals, L with gameplay.
- Dependencies: phase 1 needs none beyond the weather art. Phase 2 are sim changes: weather schedule from a seeded sfc32 stream and the tick (no Math.random or Date), SIM_VERSION bump, golden and balance re-record with a stated reason, one sim agent at a time. Owner design OK for weather effects is pre-approved. Help and the guide screen must be updated.
- GPU-suitable: no for particles and shaders; optional for texture stills.
- Owner-gated: no (design pre-approved); art look should still be checked with real-game screenshots.

## Design settled (2026-11-27)

Open questions are decided in [dynamic-weather-design-note](../done/dynamic-weather-design-note.md): cast weather overrides ambient while active, per-stage states, 3 s crossfade, seeded schedule (view-only first, then sim), reduced-motion and flash-gate rules, and file ownership versus [weather-particle-art](../brainstorm/weather-particle-art.md). Status is planned; build briefs D1 to D5.

## Remaining (2026-11-27)
Goal: finish D1-D5 view work.
Next step: D1 part 2 view hook in weather-particles-view.ts; then D2 overlays, D5 badge plus Help text. Unproven: haze blur in real WebGL (needs a real-game screenshot, SwiftShader run).
Files: src/game/**/weather-particles-view.ts, weather overlay code, Help screen. Size M. Sim-blocked: no (view-only first). Shared files: none.

## Shipped
- 2026-11-28 (weather-particles-view hook): already wired; `createWeatherParticles` is called by weather-view.ts and ambient-weather-view.ts. Pinned by new tests in weather-particles-view.test.ts (set/no-op/clear, reduced motion makes none, fade and freeze reach every emitter). Remaining: haze blur in real WebGL screenshot.
- 2026-11-28 (D5 Help text): Help lesson "Changing sky" (src/ui/screens/help-guide.ts) says weather changes during a fight and to watch the SKY badge. Test in help-guide.test.ts. Remaining: overlays, badge, sim phase 2.
- 2026-11-28 (D1 schedule tests): ambient-weather.test.ts now also pins spell length bounds, blend monotonic within a spell, negative ticks. Remaining view work: weather-particles-view hook, D2 overlays, SKY badge; sim phase 2 and haze screenshot still open.
- 2026-11-29 (weather-d5 audit): all D1, D2 and D5 view work is on main: schedule and crossfade (ambient-weather*.ts), overlays (ambient-overlays*.ts, d19ee92ea, 17bdb70f7), SKY badge (weather-view.ts, tests/e2e/weather-d5-badge.spec.ts), Help "Changing sky" (help-guide.ts, weather-d5-help.spec.ts), haze element-stage screenshots (47b3d110f). Unit tests in src/game/fx green. Remaining: sim phase 2 only (D3, D4: seeded schedule in src/core, SIM_VERSION bump, goldens). Stays in brainstorm for that.
