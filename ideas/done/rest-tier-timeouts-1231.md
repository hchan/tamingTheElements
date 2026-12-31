---
status: done
added: 2026-12-31
priority: medium
class: bug
---
# Rest tier: four browser tests timed out at 60 s

## Files
- tests/e2e/pseudo3d-depth.spec.ts
- tests/e2e/sf-juice-shot.spec.ts
- tests/e2e/slot-tooltip.spec.ts

## Outcome
Run raw-20261231-123341-full-81a264 (54855d4, tier rest): 111 passed, 4 failed at the 60 s test limit, 2 flaky.
The same specs alone on the PC: 7 of 7 passed, the 4 failed tests taking 28 to 37 s. Slow under the long run, not a
game fault. Each of the 4 now uses test.slow(). Specs: tests/e2e/pseudo3d-depth.spec.ts,
tests/e2e/sf-juice-shot.spec.ts, tests/e2e/slot-tooltip.spec.ts. Not proven until the next rest run.
