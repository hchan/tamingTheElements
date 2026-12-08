---
status: done
added: 2026-11-30
sim: no
size: S
---

# mq-add checks fork distance before queuing

Problem: a stale-fork branch is queued, then waits and fails with rc=8 only when the runner reaches it. See [merge-queue-stale-fork-threshold](../done/merge-queue-stale-fork-threshold.md).

Change: `mq-add.sh` computes the first-parent distance from the branch's merge-base to main using `MAX_FORK_BEHIND` (tools/ci/merge-queue-pure.ts) and, above it, prints "rebase first" with the rebase command and exits non-zero without queuing. Acceptance: a test (or script dry run) on a stale branch refuses at once.
