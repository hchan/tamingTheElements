---
status: done
priority: medium
added: 2026-12-19
---

# Delayed hyper S3: super.ts wiring (dark)

Source: [mvc-team-meter-and-dhc](../brainstorm/mvc-team-meter-and-dhc.md), slice S3 of [docs/design/delayed-hyper.md](../../docs/design/delayed-hyper.md).

Wire the chain call site in `src/core/sim/systems/arcade/super.ts` behind `DELAYED_HYPER_ENABLED` (stays false). No SIM_VERSION bump;
goldens and baselines byte-identical; flag-on path covered by unit tests only (`arcade/super-dhc.test.ts`).

## Outcome (2026-12-19)

Built dark. `chainSuper` in `src/core/sim/systems/arcade/super.ts` runs in `arcadeSuperSystem` before the normal start: a fresh pending Super
press (`chainPressReady`) while the team super runs inside the window (`delayedHyperReady`), with a chain target that can act and is not
silenced and one bar in the meter, ends the super without after-effects, `performSwap(..., entrance = false)` and `startSuper(..., chained)`
(emits `superStarted` with `chained` 1). All refusals are checked before the cut. `DELAYED_HYPER_ENABLED` stays false; no SIM_VERSION bump.
Tests: `arcade/super-dhc.test.ts` (flag mocked on via a getter). Left to S7: the `sim-property-checks.ts` chained-superStarted rule, the flip and bump.
