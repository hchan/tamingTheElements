---
status: idea
class: process
added: 2026-12-21
size: S
priority: high
sim: no
---

# Unqueued worktree branches are visible in coord:show

Measured 2026-12-21: 118 worktree branches had commits not on main; 83 were not in the merge queue and 26 of those had failed in the queue (`mq: <branch> rc=N`, N nonzero) and were never retried. No tick output showed it.

Add a pure module tools/ci/unqueued-branches.ts (injectable deps) and one `coord:show` line: `unqueued branches: N (failed not retried: M; newest: <branch rc=..>, ...)`. Test: tests/repo/unqueued-branches.test.ts.
