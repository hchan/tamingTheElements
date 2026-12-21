---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: bug
---

# e2e:durations per-spec seconds inflated

keyboard.spec.ts shows 142 s (solo run 20 s), ability-fx 646 s (solo 156 s). Find the cause in tools/ci/e2e-durations.ts and fix it.

## Outcome

Cause: the nightly full run uses 4 workers on one SwiftShader PC, so each test is 3-10x slower than alone (keyboard: 16 tests, 142 s in the run, 20 s solo), and `summarize` summed those contended durations as if serial. Not retries (first attempt only), not hooks. Fix: `summarize` now costs each test by its wall-clock share (interval divided by concurrent attempts), so specs sum to the run's busy wall time; one worker or no `startTime` keeps the raw duration. Test: `tests/repo/e2e-durations-wall-share.test.ts`. Re-derived from the 12ca251 nightly: keyboard 39 s, ability-fx 175 s, total 1923 s (raw sum was 5797 s). online-result.spec.ts (488 s) is first-attempt failures/timeouts. tools/ci/e2e-durations.json not re-recorded here.
