---
status: done
priority: high
added: 2026-12-23
class: process
---

# Move stage-hazards, hazard-foe-overlap, weather-d5-badge, weather-particles assertions to unit tests

## Problem

Testing Trophy / full e2e under 30 min: tests/e2e/stage-hazards.spec.ts (274 s in e2e-durations.json), hazard-foe-overlap.spec.ts (119 s), weather-d5-badge.spec.ts (129 s) and weather-particles.spec.ts (94 s) assert logic the headless sim and view-model tests can hold.

## Proposed fix

Map each assertion to a vitest test (earlier slices e2e-trophy-move-hazards-trap-art-1223 and e2e-trophy-move-weather-overlap-1223 already covered most), add the missing sim journey test, give a verdict per spec. No e2e, shared file or sim change here.

## Test

New: src/core/sim/systems/arcade/hazard-stage-journey.test.ts (4 heroes: cast, stage swap, warn at tick 401 of the fight, foe in lane, strike, end, weather over). Proven by temporary edits: WEATHER_TICKS 500 to 5000 and HAZARD_FIRST_TICKS 400 to 300 each fail all 4 cases.

## Outcome

Verdicts: stage-hazards.spec DELETABLE (one fire test; its body in support/stage-hazard-cases.ts is shared with stage-hazards-rest, so delete both together, keep one journey test named "the fire stage telegraphs its hazard, then strikes" only for the screen-reader region wiring); hazard-foe-overlap.spec TRIM to one journey test (air, the chip probe wiring); weather-d5-badge.spec TRIM to the first test ("a non-clear sky draws the SKY badge; a cast weather replaces it"), the other two are unit-pinned except the chip-row screenshot; weather-particles.spec TRIM to the reduced-motion test plus one kind (emitter wiring in the real renderer).

| Spec | Assertion | Pinned by | Verdict |
| --- | --- | --- | --- |
| stage-hazards | hero weather swaps to its stage (terrain().stage) | terrain-weather.test.ts:59; hazard-stage-journey.test.ts (new) | unit |
| stage-hazards | warn kind = stage at 400 ticks, strike after warn, ends | hazard.test.ts:94; hazard-stage-journey.test.ts (new, tick 401) | unit |
| stage-hazards | marker phase warn then active, label chip then '' | hazard-state-reader.test.ts:55; hazard-view.test.ts:78 | unit |
| stage-hazards | #liveRegion matches / (warning\|shift)$/ | hazard-view.test.ts:61,85; hazard-state-reader.test.ts:69; live-region.dom.test.ts:23 | unit (region mount in browser only) |
| stage-hazards | no page errors, screenshots under HAZARD_OUT | none | e2e smoke |
| hazard-foe-overlap | warn marker stays up with a foe in the lane | hazard-stage-journey.test.ts (new); hazard-foe-overlap.test.ts:5,10,25 | unit |
| hazard-foe-overlap | gust chip rect clears every foe box | hazard-chip-clears-foes.test.ts:14,22,30; hazard-view.test.ts:130 | unit |
| hazard-foe-overlap | probe reports chip, no console errors | none | e2e smoke |
| weather-d5-badge | non-clear sky by tick 1700 | ambient-weather-first-change.test.ts:7 | unit |
| weather-d5-badge | badge /^SKY [A-Z ]+$/, alpha > 0 | ambient-badge-fade.test.ts:10 | unit |
| weather-d5-badge | cast weather clears the badge | ambient-badge-fade.test.ts:29 | unit |
| weather-d5-badge | blend 500..999 reachable, alpha 0.5..1, then 1 | ambient-weather-first-change.test.ts:20; ambient-badge-fade.test.ts:17 | unit |
| weather-d5-badge | reduced motion alpha 1 | ambient-badge-fade.test.ts:26 | unit |
| weather-d5-badge | status chips leave badge unchanged, shot | badge model has no chip input; layout is browser-only | e2e (shot) |
| weather-particles | kinds 1-4: 3 emitters, tint > 0 | weather-emitter-counts.test.ts:21; weather-fx.test.ts:147 | unit |
| weather-particles | Eclipse 0 emitters; reduced motion 0 emitters, tint stays | weather-emitter-counts.test.ts:28,35 | unit |
| weather-particles | weather ends after 500 ticks (kind 0) | hazard-stage-journey.test.ts (new); weather-rules.test.ts:18 | unit |
| weather-particles | no page errors | none | e2e smoke |
