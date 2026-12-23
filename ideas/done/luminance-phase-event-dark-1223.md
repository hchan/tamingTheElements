---
status: done
priority: low
added: 2026-12-23
---

# Luminance phase-change event, dark (flag off)

## Problem

Slice 2 of archon-luminance-sim-slot: the luminance phase has no change event.

## Proposed fix

`luminancePhaseChangedAt(tick)` (true on each phase's first tick) and `emitLuminancePhase`, which emits the new `luminancePhase` event (kind 93) only behind LUMINANCE_SIM_ON (false). No ArcadeW slot, no SIM_VERSION bump.

## Test

tests/repo/luminance-dark.test.ts (boundary ticks, wrap, emit path inert while the flag is false).

## Outcome

Done dark. Test: tests/repo/luminance-dark.test.ts.
