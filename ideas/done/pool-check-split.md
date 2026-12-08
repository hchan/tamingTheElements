---
status: done
added: 2026-11-30
---

# Split tools/ci/pool-check.ts

pool-check.ts was 538 lines (over the 500-line guideline). Extract pacingVerdict and the PACING_* constants (and EXIT_PACING) into tools/ci/pool-pacing.ts, and isFilingSubject, Git, directCommitDone and queuedDoneReason into tools/ci/pool-done.ts. pool-check.ts re-exports them so existing imports and tests/repo/pool-check*.test.ts stay unchanged.
