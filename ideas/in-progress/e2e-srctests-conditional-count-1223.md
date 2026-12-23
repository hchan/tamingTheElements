---
status: in-progress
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

(filled on completion)
