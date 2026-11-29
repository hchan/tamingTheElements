---
status: brainstorm
added: 2026-11-29
---

# Durable disk cleanup every 30 min above 90% full

sim: no | size: small | blocked-by: none

Owner 2026-11-29: a launchd job (plist template in tools/ci/launchd/, install line printed, not auto-installed) runs every 30 min and, when the data volume is over 90% used, runs the disk guard: remove merged, clean, unlocked agent worktrees (move ~/claudetmp/rm-merged-wt.sh into tools/ci/rm-merged-worktrees.sh with a test over a temp repo), then the cache tiers. Never touches ~/claudetmp, locked worktrees or unmerged work. Test: the percent check and the worktree filter with a fake df.
