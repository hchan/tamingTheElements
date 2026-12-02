---
status: done
added: 2026-12-01
---

# Merge cheap check misses data-file tests

Why: `ratchetTestsFor` in tools/ci/merge-queue-pure.ts maps tools/ci/e2e-durations.json only to touched-specs.test.ts, so the merge cheap check missed tests/repo/e2e-p0.test.ts (commit 7c7e5b0 broke the P0 band).

Files: tools/ci/merge-queue-pure.ts and its test; union in `dataFileTests` from tools/ci/data-file-tests.ts.

Frozen: merge-queue* files are frozen until after the 02:00 push; do not start before it.

Acceptance: a test that a durations.json change selects tests/repo/e2e-p0.test.ts in the merge cheap check (fails without the change).

Size: S.
