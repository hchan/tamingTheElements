---
status: done
added: 2026-12-23
priority: high
class: bug
---

# e2e-durations --sync-src undercounts conditional tests

`buildTestsIn` (tools/ci/touched-specs.ts) counted only line-start `test(` calls, so day-rotation specs written as
`if (cond) test(...)` were stamped with too few srcTests (hero-portrait-shot 1 instead of 2, victory-still 0 instead of 5),
which hides them from the staleness check. Count `if (...) test(`, `else test(`, `&&`, `||`, `??` and
`(cond ? test : test.skip)(` forms and titled `test.skip('x', ...)`, never `test.describe`, hooks, `test.step`, `test.use`,
`test.describe.configure`, an inline `test.skip(cond, 'why')`, or a call inside a comment or string. Static count only.

## Outcome

Fixed in `countTests`/`buildTestsIn` (tools/ci/touched-specs.ts). Test: tests/repo/e2e-durations-sync-src-tests.test.ts (`buildTestsIn conditional forms`; the first case fails on the old counter). Re-stamped tools/ci/e2e-durations.json: all-screens-fit-viewport 0->1, arcade-juice 4->5, hero-portrait-shot 1->2, status-ring 2->4, victory-still 0->5.
