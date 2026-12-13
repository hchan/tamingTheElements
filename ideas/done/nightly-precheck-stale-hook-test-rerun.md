---
status: done
priority: medium
added: 2026-12-13
---

# nightly precheck: stale FAIL with a deleted test file in the morning report

Already covered, no code change. The only printers of a stored precheck result are `status()` in tools/ci/nightly-e2e.ts (the morning
report, handled by 803b20a4c: prints `precheck: stale: failing test file deleted (...)`, skips the blocker and rerun line) and the
`collect` step line, which prints the run it just made (a fresh sha, never stale). `nightly-diagnose` and `nightly-fix-logic-report`
do not read the precheck; `precheckNote` (fixer prompt, tools/ci/nightly-fix-attempt.ts) returns '' unless the precheck sha equals
the current status sha, so an old-sha FAIL never becomes a blocker there. `nightly-collect-precheck.ts` only records claude-check and
fix-dry-run failures of the current run. Verified: tests/repo/nightly-status-precheck-stale.test.ts passes (3 tests).
