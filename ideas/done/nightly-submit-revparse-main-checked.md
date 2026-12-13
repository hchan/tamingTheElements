---
status: done
added: 2026-12-13
priority: medium
---

# nightly submit: check `git rev-parse main`

`submit` and `submitRetryOn` in tools/ci/nightly-e2e.ts ignored a failed `git rev-parse main`: an empty tip made `git worktree add` fail with the
misleading reason "could not prepare the nightly worktree", and the retry path wrote an empty `failedSha` to the retry state. Both now check the
spawn result (non-zero code or output that is not 40 hex) and report "git rev-parse main failed"; submit records not-run through its usual fail path
(exit 0), submit-retry logs and returns 0 without touching the retry state. Test: tests/repo/nightly-revparse-main-checked.test.ts.
