---
status: done
added: 2026-12-13
priority: medium
size: S
sim: no
---
# builder:result: missing --e2e-result file and unknown flags

A missing or unreadable `--e2e-result` file threw an uncaught ENOENT stack trace. Now it prints `--e2e-result <path>: cannot read` and exits 2. Unknown `--flags` (outside gate, gate-log, reason, skip-reason, exit, e2e, e2e-result, followups) exit 2 with the usage lines. Test: tests/repo/builder-result-flag-validation.test.ts.
