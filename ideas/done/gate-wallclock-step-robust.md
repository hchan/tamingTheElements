---
status: done
added: 2026-12-02
---

# Gate timing and status survive a wall-clock step back

## Problem

In PC gate run raw-20261202-025801-unit-eba5ee the PC wall clock stepped back about 7 s (WSL time sync). tests/repo/pusher.test.ts measured elapsed time with Date.now() and failed (`expected -7348 to be >= 20`); the gate summary printed `depcruise ok -6.4 s`; and pc-gate-logic failureLines treated that line as failed because its regex required a non-negative number, listing depcruise as a failed stage (false red).

## Proposed fix

Time stages and tests with performance.now() (gate.ts, gate-steps.ts, gate-fast.ts, pusher.test.ts); classify a stage in failureLines by its ok token, not its number.

## Test

tests/repo/pc-gate-logic.test.ts: the line `depcruise ok -6.4 s` is not a failed stage.
