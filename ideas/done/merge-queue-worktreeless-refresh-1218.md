---
status: done
added: 2026-12-18
priority: high
sim: no
---

# merge:queue refreshes stale forks without a worktree

merge:queue refuses a branch forked more than MAX_FORK_BEHIND (20) first-parent commits behind main. Auto-rebase fails when the branch has no worktree, so rows in a deep queue go stale and the runner logs rc=8 repeatedly.

Goal: when the rebase cannot run and `git merge-tree --write-tree` reports no conflicts, merge:queue refreshes the branch itself (commit-tree with parents B and main, atomic update-ref naming the old sha). On conflicts keep the refusal and name the conflicting files. Also fix the misleading "more than 100 commits behind" text in mq-runner.
