---
status: done
added: 2026-11-30
sim: no
size: S
---

# Direct unit test for nightly-collect-precheck

`tools/ci/nightly-collect-precheck.ts` (claudeCheckStep, fixDryRunStep, recordPrecheckBlockers) is only exercised through the collect-and-fix integration tests. Add `tests/repo/nightly-collect-precheck.test.ts` with a fake FixDeps: OK/FAILED log lines with the redacted last output line, a failure becomes a `precheck:` blocker, and recordPrecheckBlockers merges into a fresh fix status or writes a new needs-human status. Mutation checks: the test fails if redaction or the merge is removed.
