---
status: done
added: 2026-11-30
priority: HIGH (owner 2026-11-30)
---

# Disk guard leaves about 200 merged worktrees because they are "dirty"

Measured 2026-11-30: 374 worktrees under .claude/worktrees, claudetmp and .scratch; 202 of their branches are already merged into main; `.claude/worktrees` is 214 GB. A sample of 40 merged worktrees: all 40 report a non-empty `git status --porcelain` (not locked). `tools/ci/disk-guard*.sh` tier 1 only removes merged AND clean AND idle worktrees, so the guard freed about 1 GB (162 to 163 GB free) while disk sat at 86%.

Do: (1) find what makes them dirty (probably untracked `.scratch/`, `node_modules` symlinks or generated logs); (2) for a merged branch, treat only ignored/untracked scratch as disposable: remove such a worktree when `git diff main...<branch>` is empty and no tracked file is modified, after copying nothing (merged work is on main); (3) test with a fixture repo (merged + untracked scratch is removed; merged + modified tracked file is kept); (4) report the GB reclaimed. Files: tools/ci/disk-guard-90pct.sh and its tier helpers, a test under tests/repo.

## Scope widened (owner, 2026-11-30, HIGH)

Not just the guard: plan a general worktree cleanup, then run it with Sonnet builders (up to 5 small slices, one per shared file). Opus plans first (read-only, plan in `.scratch/`): classify the 374 worktrees (merged+dirty, merged+clean, unmerged idle, unmerged active, locked, claudetmp/.scratch copies), what makes them dirty, safe removal rules, how to avoid recreating them (builders remove their own worktree after merge), and the reclaim target (disk to 80%). Deletion of unmerged work never happens without a branch ref kept.

## Resolution (2026-11-29)

Cleanup slices A, B2, C, D and E are merged (worktree-cleanup-b-guard-reflog-idle, -c-guard-threshold-80, -e-builder-clean-tree, plus the disk-guard tier-1 real-prune test). Measured at close-out: `df -H /System/Volumes/Data` shows 245G free, 75% used (was 86%; the 80% target is met); `git worktree list | wc -l` is 207 (was 374). Nothing left open here; the stage of `worktree-cleanup-d-merge-queue-removes-worktree` is tracked in its own file.
