---
status: done
priority: medium
added: 2026-12-20
size: S
---

# pc:probe: split PC jobs from Mac-side waiters

Measured 2026-12-20: the coordinator read 11 "queued PC jobs" that were Mac-side waiters (local check:pc / check:builder processes in cpu-slot waiting for a holder);
`pnpm e2e -- --pc-cancel` failed "cancel failed" for them because they never reached the PC. `pnpm pc:probe` should print one extra line:
PC job server jobs (running/queued) apart from Mac waiters (pid, branch, wait age) and the current holder id and age, from the cpu-slot lock dir, no new ssh.

## Outcome

Shipped: `pnpm pc:probe` prints a second line (PC jobs running/queued, Mac waiters with pid, branch and age, holder id and age) read from the cpu-slot lock dir, no ssh; omitted when that dir is missing or with `--json`. Code `tools/ci/pc-probe-waiters.ts`, test `tests/repo/pc-probe-waiters.test.ts`.
