---
status: done
added: 2026-11-29
---

# Disk guard: reclaim worktrees of finished agents

sim: no | size: small | blocked-by: none

2026-11-29 14:25: volume at 90% (97 GB free); `.claude/worktrees` holds 435 worktrees, about 318 GB. `disk-guard-tick.sh` skipped almost all as "locked worktree (owner pid alive)" and freed 0 GB. Finished agents (completed notice, clean tree, branch merged or 0 ahead) should be reclaimable even when the lock pid is the live coordinator. Rule: lock owner is the coordinator pid AND the agent's worktree has no uncommitted changes AND its branch is merged into main. Print the five largest worktrees in the tick output. Needs a test with a temp repo.

Done 2026-11-29: already shipped by c7ed15a5b (disk-guard-reclaim-finished): live-locked, merged or 0-ahead, clean, idle (30 min) worktrees are reclaimed by tier 1/6 and rm-merged-worktrees.sh; the tick prints the five largest worktrees; tests/repo/disk-guard-finished-agents.test.ts covers it with a temp repo. Dry-run is the default mode of disk-guard.sh. No further code change.
