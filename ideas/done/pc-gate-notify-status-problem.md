---
status: done
added: 2026-12-01
---

# Pin statusProblem messages in pc-gate-notify

## Problem

`statusProblem` (tools/ci/pc-gate-notify.ts) says why the PC gate status file is unusable and feeds the `RED unreadable status` line. A silent status check counts as red, yet no test names the function, so its message text could drift unnoticed.

## Proposed fix

Add tests/repo/pc-gate-notify-status-problem.test.ts pinning each branch: read error passed through, `unreadable` fallback, `not a JSON object` for `[]`, `null`, `3`, null result for `{}`, and the parser message for invalid JSON. No source change (already exported).

## Test

The new test file; mutation: dropping the `Array.isArray` check makes the `[]` case fail.
