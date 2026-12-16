---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# pool-check.ts under 500 lines

Moved the done-verdict helpers (mergedOnMain through shippedReason) to tools/ci/pool-check-done-reason.ts; pool-check.ts re-exports them (562 -> 478 lines). Test: tests/repo/pool-check-done-reason.test.ts.
