---
status: done
added: 2026-12-16
sim: no
priority: high
---

# Two reds on main from the hang-watchdog merges

1. tools/ci/vitest-hang-watchdog.ts lax-parsed argv (ci-lax-number-parse-guard): now intFlagValue.
2. PROCESS-FLOW.md section 5 exit table lacked 125 (e2e-exit-table): row added.

Tests: tests/repo/ci-lax-number-parse-guard.test.ts, tests/repo/e2e-exit-table.test.ts.
