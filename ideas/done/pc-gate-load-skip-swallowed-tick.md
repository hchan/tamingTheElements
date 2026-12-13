---
status: done
added: 2026-12-13
priority: low
---

# pc-gate load-skip test swallowed tick rejections

`tests/repo/pc-gate-load-skip.test.ts` called `await tick(...).catch(() => undefined)` in three cases, so a throw from a drifted stub left the test
checking only `calls`. Measured: with `mainSha` throwing, the old below-cap case still passed. Fix: the swallows are gone, the `ready` stub resolves
`false` (the old one rejected, which the swallow hid; the two cases failed without the catch), and one case asserts an unexpected stub throw rejects
`tick`. No production code changed.
