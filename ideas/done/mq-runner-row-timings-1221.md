---
status: done
added: 2026-12-21
priority: high
size: S
sim: no
class: process
---

# Merge queue runner logs per-row start, end and step timings

The runner log (~/claudetmp/mq-runner.log) has no per-row timestamps, so nobody can say where a row's minutes go (the fresh checkout is only about 8% of rows and about 4 s; see mq-reuse-merge-worktree-1221). Print an ISO start and end plus a duration on each row, and per-step durations (merge, cheap check, repo tests, revert) in tools/ci/mq-runner.ts. Test: a fake row run prints start, end and per-step lines in order.

## Outcome

Runner prints `mq-time: <branch> start=<iso>` / `end=<iso> total=<s>s` per row and merge-queue.ts prints `mq-step: <branch> <merge|cheap-check|repo-tests|revert> <s>s` via tools/ci/mq-row-timings.ts. Test: tests/repo/mq-row-timings.test.ts.
