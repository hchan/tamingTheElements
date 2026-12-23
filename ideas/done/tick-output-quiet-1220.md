---
status: done
added: 2026-12-20
priority: medium
---

# tick output quiet (1220)

`pc:gate tick` printed one "check DONE" line per old worktree every tick; the mq runner printed each `mq:` line twice (console plus log append while stdout is the log).

Outcome: DONE rows print once (`tte-gate/wt-checks-seen.txt`); the runner appends to the log only when stdout is not the log (`emitRunnerLine`). Tests: tests/repo/pc-gate-worktree-checks.test.ts, tests/repo/mq-runner-emit-once.test.ts.

## Outcome

Shipped: merge 12ca25150.
