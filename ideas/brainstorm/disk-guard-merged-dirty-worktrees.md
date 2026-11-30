---
status: idea
added: 2026-11-30
---

# Disk guard leaves about 200 merged worktrees because they are "dirty"

Measured 2026-11-30: 374 worktrees under .claude/worktrees, claudetmp and .scratch; 202 of their branches are already merged into main; `.claude/worktrees` is 214 GB. A sample of 40 merged worktrees: all 40 report a non-empty `git status --porcelain` (not locked). `tools/ci/disk-guard*.sh` tier 1 only removes merged AND clean AND idle worktrees, so the guard freed about 1 GB (162 to 163 GB free) while disk sat at 86%.

Do: (1) find what makes them dirty (probably untracked `.scratch/`, `node_modules` symlinks or generated logs); (2) for a merged branch, treat only ignored/untracked scratch as disposable: remove such a worktree when `git diff main...<branch>` is empty and no tracked file is modified, after copying nothing (merged work is on main); (3) test with a fixture repo (merged + untracked scratch is removed; merged + modified tracked file is kept); (4) report the GB reclaimed. Files: tools/ci/disk-guard-90pct.sh and its tier helpers, a test under tests/repo.
