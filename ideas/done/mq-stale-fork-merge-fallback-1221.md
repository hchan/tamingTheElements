---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Stale-fork auto-refresh refuses branches that merge main cleanly

merge:queue's one-shot stale-fork refresh (`ensureForkFresh` in tools/ci/merge-queue-fork.ts, called from tools/ci/merge-queue.ts) still returned rc=8 on 2026-12-21 for worktree-agent-a727b76af33bb583f, worktree-agent-ad02c0ab08a673eb1 and worktree-agent-a9e0b39ce4bfdb73f (54+ first-parent commits behind). The coordinator then ran `git merge main --no-edit` in each worktree by hand and all three merged with no conflicts. Find why the refresh failed (rebase of a branch with merge commits, dirty tree, or a worktree path check) and fall back to `git merge main --no-edit` in the branch's worktree when the rebase fails, aborting on conflicts. Test: a tests/repo case with a temp repo whose branch is 25 commits behind and holds a merge commit; it is refused today and refreshed after the fix.

## Outcome

Cause: when the rebase of a branch with a worktree failed (it replays every commit, so merge commits and edit-then-revert pairs conflict), ensureForkFresh refused with rc=8 and had no fallback. Fixed: it now runs `git merge main --no-edit` in that worktree (`mergeMainInWorktree`), aborting and refusing on conflicts. Test: tests/repo/merge-queue-stale-fork-merge-fallback.test.ts.
