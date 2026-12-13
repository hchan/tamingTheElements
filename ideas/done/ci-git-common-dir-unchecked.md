---
status: done
added: 2026-12-13
priority: medium
---
# git common dir result unchecked in e2e-red-queue and known-red

Both ran `git rev-parse --git-common-dir` without checking status; on failure the state path became a relative `tte-gate` in cwd. Now both print an error to stderr and exit 1. Test: tests/repo/ci-git-common-dir-unchecked.test.ts.
