---
status: done
added: 2026-12-01
---

# Split arena-probe.ts

## Problem

`src/game/scenes/arena-probe.ts` is 327 lines, above the keep-files-small target. It mixes the read-only getters with the dev/test-only setters that write sim state.

## Proposed fix

Move `setterProbe` (setMeter, setRoundsWon, setWeatherCharge, setWeather, grantStatus) into `src/game/scenes/arena-probe-setters.ts` behind a narrow `SetterProbeContext` (world, launch, rounds) that `ArenaProbeContext` already satisfies. No behaviour change; the `__TTE__.arena` shape is unchanged. Target about 274 lines.

## Test

New `arena-probe-setters.test.ts` drives the setters against a real `createWorld` and asserts the arcade slots, recorder invalidation, the weatherChanged event and first-free-slot status writes. Mutation check: break one setter, see the test fail.
