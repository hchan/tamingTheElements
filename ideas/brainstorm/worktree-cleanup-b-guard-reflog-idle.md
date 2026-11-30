---
status: brainstorm
priority: HIGH
size: S
---
# worktree-cleanup-b-guard-reflog-idle

Slice of the HIGH worktree cleanup (owner 2026-11-30; parent idea disk-guard-merged-dirty-worktrees). Opus plan (read it first, safe removal rules in section 3 are binding): /Users/henry.chan/tamingTheElements/.scratch/worktree-cleanup-plan.md

Files: tools/disk-guard.sh, disk-guard tests (one shared file group, no sim).

Plan slice B: idle()/finished() read the reflog ENTRY time, not file mtime (git gc rewrites logs/HEAD). Tier 1 calls worktree:prune. Tiers 5/6 also drop <gitdir>/tte-e2e-build in idle worktrees (up to 5.4 GiB). Depends on slice A (idea disk-guard-merged-dirty-worktrees) for the prune tool.

Rules: never delete unmerged work without keeping the branch ref; never stash; never touch ~/claudetmp, ~/.cache/sct-local-ci or uv; tests fail without the change; dry run is the default for anything that removes worktrees.
