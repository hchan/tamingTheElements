---
status: done
added: 2026-12-21
size: S
priority: medium
sim: no
class: chore
---

# Reuse one clean-tree worktree per merge instead of a fresh checkout

The merge runner log shows 461 "Preparing worktree (detached HEAD ...)" blocks, each checking out all 16096 files; the likely source is `tools/ci/clean-tree-test.ts:42` (`git worktree add --detach dir HEAD` then remove). Keep one persistent detached worktree and move it with `git checkout --detach <sha>` plus `git clean -fdx` (excluding the node_modules link), so only changed files are written. Fall back to a fresh add when the dir is missing or broken.

Test: a tests/repo test that the reuse path runs `checkout --detach` on an existing dir and `worktree add` only when it is missing.
Acceptance: measured seconds per clean-tree step before vs after on one merge, quoted in the Outcome.

## Outcome

Source confirmed: `withCleanWorktree` in tools/ci/clean-tree-test.ts (run by `check:builder` via `pnpm test:clean-tree`). The merge-queue's own `runOnParent` also adds a worktree but only on a failing step, so it was left alone. The step now keeps `.scratch/clean-tree/tree` and moves it with `checkout --detach --force <sha>` plus `clean -fdx -e node_modules`, falling back to remove + add when the dir is missing or broken. Measured on this worktree (worktree setup only, fn = no-op): before 4.2 s and 4.1 s per run; after 2.7 s on the first run (fresh add), then 0.25 s and 0.18 s per run. Test: tests/repo/clean-tree-test.test.ts (`syncCleanTree`).
