---
status: done
added: 2026-12-22
priority: medium
class: process
---

# mq-rebuild: one command to rebuild a branch after merge:queue rc=22

When merge:queue refuses a branch with rc=22 ("queued before the revert"), the coordinator rebuilds it by hand: list the branch's own commits, drop those reachable from a reverted sha (mq-reverted-shas.txt) that is not on main, reset the branch worktree to main and cherry-pick the rest. Add `tools/ci/mq-rebuild.ts <branch> [--dry-run]` with a pure, injectable-git selection function; it finds the branch worktree, refuses a dirty or missing one, aborts and restores the old tip on conflict, prints the old tip, and never pushes or touches main.

## Outcome

Added tools/ci/mq-rebuild.ts (pure selectOwnCommits with injectable git runner, worktree lookup, dry run, abort and restore on conflict). Test: tests/repo/mq-rebuild.test.ts. Documented in docs/REPO-MAP.md (mq-reverted-shas row).
