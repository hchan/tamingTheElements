---
status: done
added: 2026-12-13
priority: high
---

# hook-hardening docs-only test timed out on the PC gate

PC unit run raw-20261213-160017-unit-be1b99 on e3790d4: `tests/repo/hook-hardening.test.ts` "docs-only range" took 845 s (file 847 s) and
failed with the 240 s test timeout; the other 9 tests took 0.1-0.3 s. The ECONNREFUSED 127.0.0.1:3000 line in that log is an unrelated
earlier test.

## Findings

- The test already stubs `pnpm` (fake bin first on PATH), so the nested tests/repo suite never runs. Not recursive.
- 845 s is the hook's default budget (`TTE_PUSH_HOOK_BUDGET_SEC` 840) plus a few seconds: the hook's watchdog subshell (`sleep $left`)
  outlived the step, and `wait "$wpid"` blocked until the sleep ended. spawnSync blocks the worker, so vitest only reported the timeout
  afterwards. Not reproducible here: 10 isolated runs and 8 parallel runs all passed in about 0.3 s per test (3.3-4.7 s per file).
- Fix (test only, `.claude/` is out of scope): the test passes `TTE_PUSH_HOOK_BUDGET_SEC=20` and a 60 s spawnSync timeout, so such a hang
  costs 20 s and the run still completes with the hook's normal result (rc is captured before the wait).
- Possible hook-side follow-up (not done): kill the watchdog `sleep` child explicitly, or use `wait` with a pid-file, in
  `.claude/hooks/pre-push-local-ci.sh` run_step.
