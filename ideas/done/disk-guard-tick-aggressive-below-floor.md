---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
---

# disk-guard-tick: remove clean merged worktrees regardless of age when under the launch floor

Measured 2026-11-29: free disk 3.7 GB (floor 20 GB), about 490 worktrees under `.claude/worktrees`, most clean, merged and about 690 MB each. The tick's 120-minute recency filter skipped almost all, so the pool stayed at 3 of 10 builders. Change `tools/ci/disk-guard-tick.sh` (or its TS helper): when free space is under `LAUNCH_FLOOR_GB`, drop the age filter but still skip any worktree with a running agent, uncommitted changes, or commits not on main. Test: a repo test with a fake worktree list that fails without the change.

Progress (2026-11-29, stale sweep): shipped; see the merge commit for (disk-guard-tick-aggressive-below-floor) on main.
