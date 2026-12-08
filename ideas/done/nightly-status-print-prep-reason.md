---
status: done
added: 2026-11-29
sim: no
blocked-by: none
---

# nightly:status prints the fix-prep failure reason

nightly:status shows the 'could not prepare the fix worktree: <why>' reason on its own line instead of only in the status json. Files: tools/ci/nightly-status.ts plus a repo test.

Progress: 2026-11-29 prepReasonLines in tools/ci/nightly-status.ts, wired into morningReport (nightly-fix-logic-report.ts); test in tests/repo/nightly-status.test.ts.
