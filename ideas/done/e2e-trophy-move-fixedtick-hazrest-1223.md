---
status: done
priority: high
added: 2026-12-23
---

# Move fixed-tick shot and stage-hazards-rest e2e assertions to unit tests

## Problem

tests/e2e/headless-fixed-tick-shots.spec.ts (368 s recorded, 4 tests) and tests/e2e/stage-hazards-rest.spec.ts (150 s) mostly check logic (hit streak fan, camera shake, hit-stop, hazard telegraph) through a browser. Testing Trophy: e2e keeps journeys and wiring only.

## Proposed fix

Map every assertion to a unit test; add three test files for the gaps (no src change, e2e specs untouched).

## Test

src/game/fx/fixed-tick-hit-bursts.test.ts (4 tests), src/game/fx/hit-streak-view.aging.test.ts (1), src/core/sim/systems/arcade/hazard-weather-journey.test.ts (3). Each file was shown to fail when the pinned logic is broken: super shake intensity 0.008 to 0.0001 (light-vs-super test fails), streak expiry removed (aging test fails), HAZARD_FIRST_TICKS 400 to 1500 (3 journey tests fail).

## Outcome

| spec:line | assertion | new home (test path:line) | notes |
| --- | --- | --- | --- |
| headless-fixed-tick-shots:43 | shot PNG > 2000 bytes | none | screenshot sanity, no logic |
| headless-fixed-tick-shots:60,160,187 | no page errors | none | page-level smoke |
| headless-fixed-tick-shots:122-123 | foe on screen at the impact (camera framing) | src/game/fx/arena-camera.test.ts:33 | both fighters inside the margin |
| headless-fixed-tick-shots:125 | super shakes the camera | src/game/fx/fixed-tick-hit-bursts.test.ts:57 | real sim super, EventFx shake 250 ms; also event-fx-arcade.test.ts:26 |
| headless-fixed-tick-shots:127-128 | shake offset nonzero on a drawn frame | src/game/fx/camera-shake.test.ts:49 | applied offset probe |
| headless-fixed-tick-shots:138-139 | shake ends and the draw offset is 0 | src/game/views/pose-shake.test.ts:74, src/game/fx/camera-shake.test.ts:39 | guardShake hard end, no scroll offset when idle |
| headless-fixed-tick-shots:147-150 | hit-stop: clock frozen, body still, ticks advance | src/game/fx/fixed-tick-hit-bursts.test.ts:68 and src/core/sim/view.test.ts:44 | view.frozen on the landing tick |
| headless-fixed-tick-shots:152-154 | hit-stop ends within a second | src/game/fx/fixed-tick-hit-bursts.test.ts:68 | resumes within 50 ticks |
| headless-fixed-tick-shots:157 | fan has at least 9 streaks | src/game/fx/fixed-tick-hit-bursts.test.ts:57, src/game/fx/hit-streak-view.test.ts:70 | super throws strength 3 fans of 9 |
| headless-fixed-tick-shots:158-159 | fan thins on aged frames, then 0 | src/game/fx/hit-streak-view.aging.test.ts:25 | staggered fans expire; hit-streak-view.test.ts:70 for the full run-out |
| headless-fixed-tick-shots:174 | light hit throws streaks | src/game/fx/fixed-tick-hit-bursts.test.ts:79, hit-streak-view.aging.test.ts:25 | strength 0 fan of 4 |
| headless-fixed-tick-shots:176 | light hit freezes the clock | src/game/fx/fixed-tick-hit-bursts.test.ts:79 | |
| headless-fixed-tick-shots:178-179 | light hit does not shake | src/game/fx/fixed-tick-hit-bursts.test.ts:85 | logic form: the light nudge is under half the super shake in strength and length. The e2e's "isRunning false on the landing tick" is a SwiftShader frame-timing read with no unit equivalent. |
| headless-fixed-tick-shots:185 | light fan gone after aging | src/game/fx/hit-streak-view.aging.test.ts:25, hit-streak-view.test.ts:70 | |
| headless-fixed-tick-shots banner, super cut-in, mirror-foe | screenshots only | n/a | no assertion; cut-in logic in src/game/fx/super-cinematic.test.ts:103 |
| stage-hazards-rest (support :42) | stage equals the element after the weather cast | src/core/sim/systems/arcade/hazard-weather-journey.test.ts:18, terrain-weather.test.ts:59 | water, earth, air |
| stage-hazards-rest (support :56) | hazard warns with kind = stage | hazard-weather-journey.test.ts:18, hazard.test.ts:94 | real cast-then-wait journey in the sim |
| stage-hazards-rest (support :67-71) | strike is active, label empty | hazard-weather-journey.test.ts:18, src/game/fx/hazard-state-reader.test.ts:55 | |
| stage-hazards-rest (support :76) | live region says "... warning/shift" | src/game/fx/hazard-view.test.ts:61, hazard-state-reader.test.ts:68 | announcer text and the say wiring |
| stage-hazards-rest (support :77) | no page errors | none | page-level smoke |

Verdicts:
- headless-fixed-tick-shots.spec.ts: deletable (what remains is PNG size and no-error checks plus screenshots for the review; the stage-hazards.spec.ts journey and smoke set cover page errors). Page-level residue: the light-hit "no running shake" frame-timing read, which has a logic-level form above.
- stage-hazards-rest.spec.ts: deletable (the fire stage in stage-hazards.spec.ts keeps the same page wiring: DOM live region and the canvas hazard drawing; only the element differs).
