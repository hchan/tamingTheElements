---
status: brainstorm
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
