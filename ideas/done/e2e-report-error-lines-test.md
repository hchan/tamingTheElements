---
status: done
added: 2026-12-02
---

# Test errorLinesOf in e2e-report

## Problem

`errorLinesOf` (tools/ci/e2e-report.ts) turns a Playwright error message into the lines shown in a red report. The owner rule is that red detail shows file:line and the error, yet no test pins that it strips ANSI, drops blank lines, caps at `ERROR_LINES_MAX` or handles a missing message.

## Proposed fix

Add tests/repo/e2e-report-error-lines.test.ts exercising the pure function directly.

## Test

undefined and empty input give []; ANSI codes are removed; whitespace-only lines dropped; a long message is capped at ERROR_LINES_MAX. Mutation: dropping `.slice(0, ERROR_LINES_MAX)` must fail the cap case.
