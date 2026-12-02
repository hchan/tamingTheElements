---
status: done
added: 2026-12-02
---
# Disk guard removed a live builder's worktree

## Problem
`DISK_GUARD_MAX=85 sh tools/ci/disk-guard-90pct.sh` removed a locked worktree of a RUNNING builder (41 min old, no commit yet, clean). rm-merged-worktrees.sh treated a locked worktree as idle after 30 min without file changes; a builder waiting on a gate writes nothing, and "0 ahead of main" holds for every fresh builder.

## Proposed fix
Never remove a locked worktree when a process has its cwd inside it (lsof, overridable with DISK_GUARD_LIVE_CMD) or when it is 0 ahead of main and its `.git` file is younger than LOCK_NEW_MIN (360) minutes. worktree-prune.ts already has a created-time min-age (120) on the unlocked path.

## Test
tests/repo/rm-merged-worktrees-live.test.ts: locked old 0-ahead worktree with a fake live probe stays; young one stays; old without probe is removed.
