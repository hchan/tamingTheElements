---
status: done
added: 2026-12-02
---

# Pin greenSkippedSmoke with a unit test

## Problem

`greenSkippedSmoke` (tools/ci/e2e-failure-detail.ts) prints the skipped-@smoke summary after a green router run (Playwright exits 0 on skips). It has no direct test, and its contract is that it never throws: a throw on a malformed report would break the router's end of run.

## Proposed fix

Add tests/repo/e2e-failure-detail-green-skipped.test.ts covering invalid JSON, empty input, JSON `null`, a report with no skipped smoke tests, and one skipped @smoke test whose summary names it.

## Test

The new file itself. Mutation: remove the try/catch in `greenSkippedSmoke`; the invalid-JSON case then throws.
