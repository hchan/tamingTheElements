---
status: done
added: 2026-12-23
sim: no
size: M
priority: high
class: chore
---

# merge:queue reuses one persistent scratch worktree instead of a fresh detached worktree per step

The merge queue (about 58 rows, oldest about 260 min) spends minutes per row on `Preparing worktree (detached HEAD ...)` plus `Updating files ... /16329` for its parent-baseline re-runs (`runOnParent` in tools/ci/merge-queue.ts: cheap-check revert verdict and the tests/repo guard, which adds and removes a worktree every call). See `grep -n 'Preparing worktree' ~/claudetmp/mq-runner.log | tail` and the mq-step timing lines.

Goal: reuse ONE persistent worktree under `.scratch/merge-queue-parent` (gitignored), reset per use with `git checkout --detach --force <sha>` + `git clean -fdx -e node_modules` (`syncCleanTree` in tools/ci/clean-tree-test.ts already does this), recreated only when missing or broken. Same checks, rc codes and revert semantics. The merge lock already serialises merge:queue (`withMergeLockAsync`, exit 6), so no second lock.

## Outcome

Done: `runOnParent` now calls `prepareParentTree` (tools/ci/merge-queue-worktree.ts, built on `syncCleanTree`), reusing `.scratch/merge-queue-parent`. Measured on this repo: worktree add 3315 ms + remove 1594 ms per call before; reuse 171-767 ms after. Test: tests/repo/mq-reuse-merge-worktree.test.ts.
