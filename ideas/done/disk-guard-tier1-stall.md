---
status: done
added: 2026-12-15
sim: no
priority: medium
size: S
---
# disk-guard tier 1 stalls at the 40 s tier limit every run

Evidence: `~/Library/Logs/dev.tte.disk-guard.log`, 2026-12-16 00:50Z to 03:46Z: every tier-1 pass logs `stalled=40s` (elapsed 40-44 s), so `disk-guard-tick.sh` reports "1 failed action(s) or stalled tier(s)" and the coordinator tick shows RED disk-guard although disk is 78-80% and worktrees are still removed (`worktrees_removed` 4-7) by a later pass.

Goal: find what tier 1 waits on (du of large worktrees is the likely cost), make it finish inside `DISK_GUARD_TIER_SEC` or split it, so the tick stops reporting a permanent RED.
Files: tools/ci/disk-guard.sh, tools/ci/disk-guard-tick.sh, matching test under tests/repo.
Acceptance: a test with a fake slow tier shows no "stalled" when the work resumes across passes, or the limit is per-action; the tick is green at 80% used.
