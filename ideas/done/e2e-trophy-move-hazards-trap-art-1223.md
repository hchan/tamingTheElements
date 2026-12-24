---
status: done
priority: low
added: 2026-12-23
---

# Move stage-hazards and trap-art e2e checks to unit tests

## Problem

tests/e2e/stage-hazards.spec.ts (274 s) and tests/e2e/trap-art.spec.ts (175 s) assert functional facts that vitest can pin (Testing Trophy: unit over e2e).

## Proposed fix

Map every assertion to a unit test, add tests for the gaps, so the specs can be deleted later (this WP deletes nothing).

## Test

New: src/core/sim/systems/arcade/trap-art-timeline.test.ts, a wall case in src/game/fx/trap-view.test.ts, a marker case in src/game/fx/hazard-state-reader.test.ts. Each fails when the pinned logic is broken (checked by temporary edits).

## Progress

- 2026-12-23 builder: mapped both specs, added the three test groups.

## Outcome

New tests: `src/core/sim/systems/arcade/trap-art-timeline.test.ts` (hero kind, arming/armed timing, wall clamp), the wall case in `src/game/fx/trap-view.test.ts:70`, the marker case in `src/game/fx/hazard-state-reader.test.ts:54`. Each was shown to fail with the logic temporarily broken (TRAP_ARM_TICKS 31, decal tuck 0, active label not empty, trap clamp off the right edge); sources restored. No src behaviour changed, e2e specs untouched.

| Spec assertion | Covered by |
| --- | --- |
| stage-hazards: weather charge 1000 plus weather input swaps to the hero's element stage (`terrain().stage`) | src/core/sim/systems/arcade/terrain-weather.test.ts:59 |
| stage-hazards: first warning of kind = stage, phase warn, HAZARD_FIRST_TICKS (400) into the fight, warn 50 ticks (earth 100) | src/core/sim/systems/arcade/hazard.test.ts:94 and :79 |
| stage-hazards: strike follows the warning, then ends | src/core/sim/systems/arcade/hazard.test.ts:94 |
| stage-hazards: marker kind, phase 'warn' with chip label, then phase 'active' with label '' | src/game/fx/hazard-state-reader.test.ts:54 (new); label text also src/game/fx/hazard-view.test.ts:78; sim view hazard.test.ts:302 |
| stage-hazards: #liveRegion text matches / (warning\|shift)$/ | src/game/fx/hazard-view.test.ts:61 and :85 (lines), hazard-state-reader.test.ts:~70 (one say per onset); region mount src/game/a11y/live-region.dom.test.ts:23 |
| stage-hazards: no page errors, screenshots only with HAZARD_OUT | page-level smoke, no unit equivalent |
| trap-art: sindarosa kind 3, curomo 2, cyclonius 4 laid by the hero's element | src/core/sim/systems/arcade/trap-art-timeline.test.ts (new); also trap.test.ts:71 |
| trap-art: label contains 'arming' at 14 ticks, not after 44 | trap-art-timeline.test.ts (armed event only after 30); label text src/game/fx/trap-fx.test.ts:8 and trap-view.test.ts:53 |
| trap-art: Ember Moth kind 5 with withSummons, arming then armed | src/core/sim/systems/arcade/trap-moth.test.ts:43 |
| trap-art: wall trap x = 0 / 1920-56, drawnL >= 0, drawnR <= 1920 | trap-art-timeline.test.ts (x clamp), src/game/fx/trap-view.test.ts:70 (new), trap-fx.test.ts:78 |
| trap-art: World Tour fight lays traps (traps().length > 0) | sim: trap.test.ts:82; the tour screen wiring is page-level smoke, no unit equivalent |
| trap-art: no page errors | page-level smoke, no unit equivalent |
