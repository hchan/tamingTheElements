---
status: done
added: 2026-12-19
sim: no
size: S
priority: medium
---

# Pin retryStopCause and shouldResubmitRetry

Table-driven pure tests for `retryStopCause` and `shouldResubmitRetry` (tools/ci/nightly-fix-logic-judge.ts): auth text beats exit codes, 99/94/95 mapping, timeout vs signal split by started-output, default router-stopped, resubmit only for queued-never-started within the time left.

## Files

- `tests/repo/nightly-retry-stop-cause.test.ts`
