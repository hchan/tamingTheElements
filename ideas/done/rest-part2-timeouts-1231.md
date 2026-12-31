---
status: done
added: 2026-12-31
priority: medium
class: bug
---
# Rest tier: seven more browser tests timed out

## Files
- tests/e2e/arcade-juice.spec.ts
- tests/e2e/fx-rake-colour.spec.ts
- tests/e2e/ghost-bar-shot.spec.ts
- tests/e2e/hit-debris-shot.spec.ts
- tests/e2e/hit-mark-element.spec.ts

## Outcome
Run raw-20261231-150910-full-8dfc26 (806f14a, tier rest, shard 2): 102 passed, 7 failed, all on the test time limit,
9 flaky. The same files alone on the PC (raw-20261231-154930-short-610fe7): 12 of 12 passed; the 60 s tests took
30 to 38 s and the 180 s tests about 85 to 105 s. The fire hit-mark case was not in that rerun (the day's pick was
earth). Slow under the long run, not a game fault. Specs: tests/e2e/arcade-juice.spec.ts,
tests/e2e/fx-rake-colour.spec.ts, tests/e2e/ghost-bar-shot.spec.ts, tests/e2e/hit-debris-shot.spec.ts,
tests/e2e/hit-mark-element.spec.ts. Not proven until the next rest run.
