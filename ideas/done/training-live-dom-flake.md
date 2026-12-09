---
status: done
added: 2026-12-01
---

# training-live.dom.test flakes with "document is not defined" (second pass)

## Problem

The 20 ms sampler in `src/game/app/training.ts` (`history.sample` builds DOM) fired after teardown in nightly reds even though
`training-live-timer-leak` made dispose clear it. The input-display module itself has no timers.

## Findings

- Not reproducible locally: 8 full runs and 6 single-test runs all green before the change (load-dependent).
- Residual path: a `clearInterval` that misses the interval (fake/real timer swap between mount and dispose) leaves a live tick.

## Fix

The sampler tick returns early once `disposed`. New test "a sampler tick that fires after dispose does not touch the DOM"
simulates a missed clear and fails without the guard (confirmed: DOM text grew from x5 to x55 ticks). Dom test x5 after: 5/5 pass.
