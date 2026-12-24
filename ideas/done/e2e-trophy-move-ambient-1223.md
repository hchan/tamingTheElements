---
status: done
priority: high
added: 2026-12-23
---

# Move ambient-weather and ambient-overlays e2e checks to unit tests

## Problem

tests/e2e/ambient-weather.spec.ts (149 s), ambient-overlays.spec.ts (89 s) and ambient-overlays-stages.spec.ts (10 s) check logic (blend weights, overlay state switching, cast duck, lightning gate, reduced motion) through a browser. Testing Trophy: e2e keeps journeys and wiring only.

## Proposed fix

Map every assertion to a unit test; add src/game/fx/ambient-weather-wiring.test.ts (both views on one fake scene) for the gaps.

## Test

src/game/fx/ambient-weather-wiring.test.ts (13 tests). Each was shown to fail when the pinned logic is broken: AMBIENT_SHARE 0.6 to 0.5 (4 fail), stage-kind doubling guard removed (4), cast duck input forced false (1), reduced weight snap removed (1), overlay midpoint 500 to 700 (4), reduced check removed from Lightning (1), FLASH_TICKS 6 to 3 (1), reduced check removed from overlayLayers (2), storm splash layer dropped (3).

## Outcome

Mapping (W = wiring test file src/game/fx/ambient-weather-wiring.test.ts; OV = ambient-overlays.test.ts; OVV = ambient-overlays-view.test.ts; AW = ambient-weather.test.ts; AWV = ambient-weather-view.test.ts; all in src/game/fx/).

ambient-weather.spec.ts
- mid-crossfade weight in (0,1), tint > 0 -> W "mid-crossfade: partial tint" (4 stages, weight and tint computed from literals). Schedule reaches mid-crossfade: AW "crossfades linearly over 3 s" (:52); sim schedule: src/core/sim/systems/arcade/ambient-weather-step.test.ts.
- mid-crossfade emitters > 0 -> overlay emitter counts W (2/3/3/2 per state) and OVV "set builds one started emitter per layer"; stage-kind particles run before the midpoint: W "before the midpoint". Live emitted particle count: page-level smoke, no unit equivalent.
- cast weather: duck 0, weight 0, emitters 0 -> W "a cast weather ducks" (also fade back); CastDuck alone: AWV :37.
- schedule drives overlay state, equals ambient state, emitters > 0 -> W "mid-crossfade" (overlay state equals sim state past blend 500) plus OV "overlayStateFor" (:90); cast clears it -> W "a cast weather ducks".
- reduced motion: tint > 0, emitters 0, not clear -> W "reduced motion" (weight is the state intensity, not the crossfade mix, overlay emitters 0, particle factory told reduced); also ambient-weather-view-state.test.ts:107.
- Fire/Water/Earth/Air stage: tint, emitters -> W "%s stage mid-crossfade" (stage 1..4). `terrain().stage` equals the Versus Arena pick, and the Fight! button flow: page-level smoke, no unit equivalent (see versus-stage-pick.spec.ts).
- no console errors: page-level smoke, no unit equivalent.

ambient-overlays.spec.ts
- stage starts clear with 0 emitters -> OVV :133 and W "every state runs its own emitters".
- each state of each stage: state set, emitters > 1 -> W "every state runs its own emitters when forced" (all 9 states, literal counts), OV :11 (per stage/state layer counts) and OVV :152.
- particles alive > 3 per state: page-level smoke, no unit equivalent (needs Phaser emission).
- back to clear -> emitters 0 -> W and OVV :152.
- storm flashes once per strike (flash > 0, flashes >= 1, refused 0) -> W "polling every 6 ticks ... seed 7", OVV :198, OV :63 (gate counts) and :84 (6 tick flash length).
- reduced motion: state storm, emitters 0, flashes 0, flash 0 -> W "reduced motion: a strike tick draws no flash", OVV :166 (no emitters), OV :63 (no strikes when reduced).

ambient-overlays-stages.spec.ts (shots only)
- the weather cast swaps the stage (terrain stage and backdrop settle): src/core/sim/systems/arcade/terrain-weather.test.ts:16; the terrain repaint: page-level smoke, no unit equivalent.
- each overlay state is set on each stage: W "every state runs its own emitters" (overlay is stage independent; the six states are a subset of the nine). Screenshots: visual only, no unit equivalent.

The three specs can be deleted once the owner accepts the page-level items above (live particle counts, versus stage pick flow, console errors, shots) as covered by other journey specs. No src change, no src/core change, e2e specs untouched.
