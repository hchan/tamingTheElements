---
status: done
priority: high
class: process
added: 2026-12-23
---

# Merge-queue repo guard reruns only the failing files on the parent

## Problem

When a merge touches package.json the repo guard runs the whole `--project repo` (811-827 s measured 2026-12-22). When that run is red it ran the whole project again on the pre-merge parent (about 13 min more), holding the merge lock 30+ min (SLO merge breach).

## Proposed fix

Run the parent baseline (and the clean-worktree rerun) only on the failing test files of the merged run (`failingFiles`), then compare failing test ids as before. A green merged run still runs no parent.

## Test

tests/repo/merge-queue-repo-guard.test.ts ("the parent and clean reruns run only the failing files").

## Outcome

Done in tools/ci/merge-queue-repo-guard.ts; test tests/repo/merge-queue-repo-guard.test.ts. Estimated saving (not measured): about 13 min of merge lock per red whole-project merge, since the parent run shrinks from the whole project to the few failing files.
