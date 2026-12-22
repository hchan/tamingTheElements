---
status: done
added: 2026-12-18
priority: high
sim: no
size: S
---

# guards-for-files lists the glob-scanning hygiene tests, and builders run it

Evidence 2026-12-18: the 12-branch risk batch (risk-batch-gate-1218, PC job raw-20261218-234950-unit-1a3e46) went red on 8 tests/repo hygiene tests, all from builder branches that passed their own checks: file-size (pool-check.ts 504 > 500), ideas-no-done-twin, no-host-literals, no-low-test-timeouts, spawn-timeout-guard, test-timeout-floor, tools-ci-cli-referenced, tools-ci-headers. `tools/ci/guards-for-files.ts main` on that branch lists 90 tests but only 2 of those 8: tests that scan a glob (tools/**, tests/repo/**, ideas/**) are not mapped to the files they cover.

Goal: guards-for-files.ts maps a changed path to every tests/repo test whose scan glob covers it (a small table of glob -> test for the hygiene tests is fine), and .claude/agents/wp-implementer.md step 6 tells builders to run `corepack pnpm exec vitest run --project repo $(corepack pnpm exec tsx tools/ci/guards-for-files.ts main)` before committing.

Test: a changed tools/ci/x.ts yields file-size, tools-ci-headers, tools-ci-cli-referenced and no-host-literals; a changed tests/repo/x.test.ts yields the three timeout tests; a changed ideas/brainstorm file yields ideas-no-done-twin.
