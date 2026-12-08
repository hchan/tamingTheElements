---
status: done
added: 2026-11-30
---

# nightly:fix status "red-unfixed: could not prepare fix worktree"

The scout read the newest nightly-fix status as red-unfixed with "could not prepare fix worktree" while the precheck was red.
Find the code path that prints it (grep tools/ci for the message), reproduce with `pnpm nightly:fix --dry-run`, and fix the cause
(likely worktree prune/cleanup racing the fix job, a stale branch name, or a disk guard removal). Add a test that fails without the fix. Small/medium, tools/ci only.

Merged: 3e298051f (Merge disk-guard keeps nightly fix worktrees (nightly-fix-could-not-prepare-fix-worktree))
