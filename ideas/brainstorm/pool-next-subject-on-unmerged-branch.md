---
status: idea
added: 2026-12-02
sim: no
size: S
---
# pool:check --next lists slugs already built on an unmerged branch

## Problem
`pool:check --next` printed `candidate arena-floor-contrast-air-water`, yet branch `worktree-agent-afa3261327df3e8cd` already has commit 955a343d8 "... (arena-floor-contrast-air-water)". That builder did not move the idea to ideas/done. `tools/ci/pool-done.ts` (queuedDoneIndex, ~line 25-45) only detects "done on unmerged branch" through an `ideas/done/<slug>.md` file on a branch, so a coordinator launches duplicate work.

## Proposed fix
In `tools/ci/pool-done.ts` add `builtOnBranchIndex`: ONE `git log --branches='worktree-agent-*' --not main --no-merges --source` call; a non-filing commit whose subject ends `(<slug>)` gives `built on unmerged branch <b> (idea not moved)` through queuedDoneChecker. Exit codes unchanged.

## Test
tests/repo/pool-next-subject-on-unmerged-branch.test.ts: a branch with commit "Do X (slug-a)" and no done file makes slug-a a non-candidate; slug-b stays one.
