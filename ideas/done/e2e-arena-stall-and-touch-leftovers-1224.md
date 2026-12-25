---
status: done
class: tooling
added: 2026-12-24
priority: medium
sim: no
---

# e2e: retried arena tests (30-60 s stalls) and leftover touch tests

## Problem

The full PC browser run on dcda32b02 (175 tests, 14m18s, 3 workers) passed, but three tests failed once and passed on retry: arcade-local "touch buttons sit over the P1 boxes only" (60 s timeout), arcade Rematch click (30 s `locator.click` timeout, stuck at "performing click action") and tutorial.spec.ts:88 (60 s timeout). Touch-only tests should be gone since 2026-11-19 (no phone or touch support).

## Plan

1. Remove touch-only browser tests, keeping any non-touch coverage.
2. Find out from the collected evidence what the page does during the stalls; fix only a proven cause.

## Findings (measured 2026-12-24)

Probe: a temporary spec (not committed), 3 copies in parallel on the PC, SwiftShader, 640x360. It timed long tasks, frame gaps and a CDP CPU profile per step.

- The guess "main thread blocked" holds for Rematch and arena load.
- Rematch click: one long task. In the profiled copy 9.85 of 9.9 s was `loseContext`, from the throwaway WebGL support probe in `src/game/boot/webgl-check.ts`, which ran on every match start.
- Same-load A/B (PC load1 about 10 to 15, 3 samples each): Rematch click 3.8 / 6.4 / 7.2 s before, 0.1 / 0.1 / 0.1 s after. Click to arena ready 5.9 to 8.2 s before, 5.7 to 6.5 s after. So much of the wait moved into the arena wait (other GPU calls drain the same queue); the total gain is small. What changed is that the click itself no longer blocks.
- Fight! to arena ready: 26.9 to 31.9 s at load1 18 to 22, 4.8 to 5.5 s at load1 8 to 10. It follows PC load, not the fix. In the heavy run half or more of the long tasks was Phaser texture upload (`_processTexture`).

## Outcome

- Removed the touch-only tests; the shared arcade page test now casts the Super with the X key.
- WebGL support is probed once per page after a success. Test that fails without it: `src/game/boot/webgl-check.test.ts`.
- Not proven: that the arcade Rematch flake is gone (it was never reproduced; only the blocking step was removed).
- Not fixed: tutorial.spec.ts "Skip ... Escape" (three arena boots in one 60 s test). Its cost is the arena boot under load; no safe small change found, so the spec is unchanged.
