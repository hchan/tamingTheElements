---
status: done
added: 2026-12-02
---

# e2e report flags skipped smoke tests

## Problem

tools/ci/e2e-report.ts counts skipped tests per tier but never flags them, so a skipped @smoke test passes silently.

## Proposed fix

Print `skipped @smoke: <spec> > <title>` per skipped @smoke test and count them in the failure summary (done: skippedSmokeLines, skippedSmokeFromJson, `skippedSmoke` option). Skipped non-smoke tests are unchanged.

## Test

tests/repo/e2e-report.test.ts: one case with a skipped smoke row (flag and count), one with a skipped non-smoke row (neither).
