---
status: done
priority: HIGH
size: S
added: 2026-11-29
---
# worktree-cleanup-b-guard-reflog-idle

Slice of the HIGH worktree cleanup (owner 2026-11-30; parent idea disk-guard-merged-dirty-worktrees). Opus plan (read it first, safe removal rules in section 3 are binding): /Users/henry.chan/tamingTheElements/.scratch/worktree-cleanup-plan.md

Files: tools/disk-guard.sh, disk-guard tests (one shared file group, no sim).

Plan slice B: idle()/finished() read the reflog ENTRY time, not file mtime (git gc rewrites logs/HEAD). Tier 1 calls worktree:prune. Tiers 5/6 also drop <gitdir>/tte-e2e-build in idle worktrees (up to 5.4 GiB). Depends on slice A (idea disk-guard-merged-dirty-worktrees) for the prune tool.

Rules: never delete unmerged work without keeping the branch ref; never stash; never touch ~/claudetmp, ~/.cache/sct-local-ci or uv; tests fail without the change; dry run is the default for anything that removes worktrees.

## Shipped (cleanup-b-guard-idle)
Shipped in tools/ci/disk-guard.sh: idle() and finished() read the last HEAD reflog entry time (reflog_age_min), not the logs/HEAD mtime; `uv cache clean` removed from tier 7 (never-touch rule). Test: tests/repo/disk-guard-reflog-idle.test.ts. Not done here (file-sharing with slice A/C; follow-up): tier 1 calling worktree:prune, tier 5/6 dropping `<gitdir>/tte-e2e-build`.
