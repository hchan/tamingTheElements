---
status: done
added: 2026-12-01
---

# training.ts setTimeout fires after dom test teardown (document is not defined)

## Problem

gate:fast test:dom reported one unhandled `ReferenceError: document is not defined`. The 20 ms sampler `setInterval` in
`src/game/app/training.ts` (calls `history.sample`, which touches `document`) kept running because the live-match test
"a finished match restarts instead of showing results" never disposed the page it mounted, so the interval fired after the
happy-dom environment was torn down. The error is timing dependent and did not reproduce in local reruns.

## Proposed fix

The tests dispose every mounted page in `afterEach` (and restore real timers).
`dispose()` already cleared the interval; training.ts has no other timers.

## Test

`training-live.dom.test.ts`: afterEach disposal, plus a fake-timer test that `dispose()` leaves `vi.getTimerCount() === 0`.
