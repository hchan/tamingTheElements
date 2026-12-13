---
status: done
added: 2026-12-13
---

# nightly status: precheck FAIL naming deleted test files is stale

`status()` prints `precheck: stale: failing test file deleted (<files>)` instead of the FAIL blocker, and skips the rerun line, when every
test file named in the stored precheck no longer exists in the repo. A file that still exists, or no named test file, keeps the blocker.
Test: tests/repo/nightly-status-precheck-stale.test.ts.
