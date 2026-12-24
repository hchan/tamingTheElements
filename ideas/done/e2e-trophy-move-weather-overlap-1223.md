---
status: done
priority: low
added: 2026-12-23
---

# Move weather, hazard-overlap and terrain-chips e2e checks to unit tests

Progress: claimed 2026-12-23; assertions listed, gaps covered by six new test files (below); the specs are not deleted here.

## Problem

Testing Trophy: tests/e2e/weather-d5-badge, weather-particles, hazard-foe-overlap, terrain-chips-water and stage-ambient (about 440 s) assert logic that unit tests can hold.

## Proposed fix

Map each assertion to an existing or new vitest test, so a later slice can delete the specs.

## Test

New: `src/core/sim/systems/arcade/ambient-weather-first-change.test.ts`, `src/game/hud/ambient-badge-fade.test.ts`, `src/game/fx/weather-emitter-counts.test.ts`, `src/game/fx/stage-ambient-budget.test.ts`, `src/game/fx/hazard-chip-clears-foes.test.ts`, `src/game/fx/terrain-water-stage-chips.test.ts`.
Each fails when its logic is broken (checked by hand: badge alpha base 0.5 to 0.3, one emitter layer skipped, chipClearY returning cy, WATER +HP renamed, AMBIENT_FIRST_MAX_TICKS 1500 to 1800, steady count forced to 1).

## Outcome

Mapping (spec assertion -> test):

weather-d5-badge.spec
- non-clear sky by tick 1700 -> ambient-weather-first-change.test.ts:7 (all stages, seeds 1..60); schedule pins ambient-weather-more.test.ts:20,38,61
- badge matches `^SKY [A-Z ]+$` -> ambient-badge-fade.test.ts:10; ambient-badge.test.ts:9
- skyAlpha > 0 -> ambient-badge-fade.test.ts:10
- cast weather replaces badge (setWeather(2)) -> ambient-badge-fade.test.ts:29; ambient-badge.test.ts:14,56
- crossfade blend in 500..999 reachable -> ambient-weather-first-change.test.ts:20; 150-tick fade ambient-weather-more.test.ts:38
- fade alpha 0.5..1, then 1 settled -> ambient-badge-fade.test.ts:17
- reduced motion alpha 1 mid-fade -> ambient-badge-fade.test.ts:26; ambient-badge.test.ts:26
- status chip row leaves badge unchanged -> page-level smoke (layout of chips vs badge; badge model has no chip input), no unit equivalent; screenshot only
- no console errors -> page-level smoke

weather-particles.spec
- kinds 1-4 run 3 emitters -> weather-emitter-counts.test.ts:21
- tint > 0 per kind, reduced keeps tint -> weather-fx.test.ts:147 (tintAlpha), weather-view.test.ts:285
- Eclipse (5) runs 0 emitters -> weather-emitter-counts.test.ts:28
- weather ends after 500 ticks (kind 0) -> weather-rules.test.ts:18,123 (WEATHER_TICKS 500), terrain-weather.test.ts:124
- reduced motion 0 emitters -> weather-emitter-counts.test.ts:35; weather-particles-view.test.ts:80
- screenshots -> optional (SHOT_DIR), not asserted

hazard-foe-overlap.spec
- lane chevrons dim under a fighter -> hazard-foe-overlap.test.ts:5,10,25 (+ audit and mutation files)
- first hazard warns at tick 400, kind by stage -> hazard.test.ts
- gust chip clears every fighter box -> hazard-chip-clears-foes.test.ts:14,22,30; hazard-view.test.ts:130-158
- warning chip reported by the probe -> page-level smoke (probe wiring)
- no console errors -> page-level smoke

terrain-chips-water.spec
- stage 2 after Curomo weather -> terrain-weather.test.ts:59
- labels >= 3 matching WATER/HP/HEAL -> terrain-water-stage-chips.test.ts:11
- chip and label depth < -0.6 -> terrain-water-stage-chips.test.ts:11; terrain-view-chips.test.ts:69
- one chip drawn, alpha >= 0.9 when far -> terrain-water-stage-chips.test.ts:24; terrain-view-chips.test.ts:21
- near fighter chip fades / flips -> terrain-view-chips.test.ts:180,195, terrain-view-chips-place.test.ts:64-110
- wall edges keep chips inside view -> terrain-view-chips.test.ts:155,169
- hint clock 140 ticks, chips opaque -> terrain-view-chips.test.ts:98,115,128
- park spots clear of chips / real pixel overlap with the drawn head -> page-level smoke (camera and sprite scale), no unit equivalent

stage-ambient.spec
- particles > 3, <= cap 48 per element -> stage-ambient-budget.test.ts:11 (steady count); stage-ambient.test.ts:17
- emitters > 0 per element -> stage-ambient-budget.test.ts:17; stage-ambient-view.test.ts:71
- reduced motion: 0 emitters -> stage-ambient-budget.test.ts:17; stage-ambient-view.test.ts:97
- screenshot size > 2000 bytes, no console errors -> page-level smoke
