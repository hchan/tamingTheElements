---
status: done
added: 2026-12-02
---

# gpu-client-review time-based test flakes

## Problem

Wall-clock dependent tests failed once under load: `tests/repo/gpu-client-review.test.ts` "is time-based and hints at attach/cancel" (`expected 3 to be greater than 3`: ssh spawns were slow, so fewer polls fit in the 700 ms window), `tests/repo/pc-probe.test.ts` "gives up at the time limit", and `tests/repo/gpu-jobs-cli.test.ts` "waitRaw single-flight" (fixed 400 ms real settle delay). Before the fix, 20 serial runs of each file: review 20/20, pc-probe 20/20, gpu-jobs-cli 17/20 (the failures need load to show for the other two).

## Proposed fix

- `queueClient` takes an optional `Clock` (`now`, `sleep`); default is Date.now and setTimeout, so production is unchanged. The review test uses a virtual clock: exactly 8 log calls in a 700 ms window at 100 ms poll.
- pc-probe: the stub sleeps 30 s and the elapsed bound is 20 s, so the check no longer races the load (the probe kills the stub at its 400 ms limit).
- single-flight: wait for the loop's next fake timer (`vi.getTimerCount()`) instead of a fixed 400 ms.

## Test

The three tests themselves; repeat counts before and after are in the commit report.
