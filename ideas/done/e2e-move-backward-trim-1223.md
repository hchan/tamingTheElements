---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Trim tests/e2e/move-backward.spec.ts

Owner goal: full e2e at most 30 min. Cut the move-backward spec by 40% or more while keeping every assertion
(blind sim reads instead of two-rAF waits, one evaluate for many ticks).

## Outcome

The spec was already one test. The three `sample(...)` legs now step 36 ticks (was 60); every assertion is unchanged. Walk cycle: 4 frames at 24 px (backward) or 30 px (forward) per frame, about 19 / 24 ticks at an assumed 5 px per tick, so 36 ticks covers at least 1.5 cycles.

Test time 18.4 s -> 10.7 s (-42%). Before: PC e2e 20261223-092238-short-14adb5. After: PC e2e 20261223-092946-short-f5f84d. Both passed. The nightly 199 s figure was load-inflated.
