---
status: done
priority: HIGH
size: M
added: 2026-11-29
---
# worktree-cleanup-d-merge-queue-removes-worktree

Slice of the HIGH worktree cleanup (owner 2026-11-30; parent idea disk-guard-merged-dirty-worktrees). Opus plan (read it first, safe removal rules in section 3 are binding): /Users/henry.chan/tamingTheElements/.scratch/worktree-cleanup-plan.md

Files: tools/ci/merge-queue.ts, merge-queue-pure.ts, mq-add.ts, merge-queue tests (one shared file group, no sim).

Plan slice D: after a green merge the queue removes the branch worktree by default (unlock, archive per rules 3-4, branch -d only if ancestor-merged, one outcome line); flag --keep-worktree; pure cleanupPlan(). Prevents about 0.6 GiB per merge. Runs after slice A.

Rules: never delete unmerged work without keeping the branch ref; never stash; never touch ~/claudetmp, ~/.cache/sct-local-ci or uv; tests fail without the change; dry run is the default for anything that removes worktrees.

Resolution 2026-11-30: merged (merge:queue removes the merged worktree, 9f320aaaa).
