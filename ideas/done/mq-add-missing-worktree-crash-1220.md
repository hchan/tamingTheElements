---
status: done
added: 2026-12-20
priority: medium
class: bug
---

# mq-add crashes when the branch worktree was pruned

`tools/ci/mq-add-merge-main.ts` threw `TypeError: Cannot read properties of undefined (reading 'split')` when `git status` failed in a removed worktree (stdout undefined). It must refuse with `mq-add: NOT queued (worktree for <branch> missing; run \`git worktree add <path> <branch>\`)` and a nonzero exit.

## Outcome

Fixed: gitDeps.dirtyFiles throws WorktreeMissingError, mergeMainIfBehind turns it into the clean refusal (rc 4). Test: tests/repo/mq-add-merge-main.test.ts ("missing worktree").
