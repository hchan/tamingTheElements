---
status: done
added: 2026-11-29
sim: no | size: S
blocked-by: none
---

# Disk guard ignores locks held by the long-lived coordinator pid

Problem: every `.claude/worktrees/agent-*` lock names the same pid (the coordinator session, alive for days), so `tools/ci/disk-guard.sh` skips "locked worktree (owner pid alive)" and frees nothing; about 495 merged worktrees (about 690 MB each) stay while free disk is about 4 GB.

Work: in tier 1, treat a lock as live only if the worktree had a file change in the last 30 minutes (or a process has it as cwd); otherwise a clean, merged worktree is removable. Test: a locked, clean, merged, idle fixture worktree is removed under the floor; a recently modified one is kept. Follows [disk-guard-tick-aggressive-below-floor](../brainstorm/disk-guard-tick-aggressive-below-floor.md).

Progress: 2026-11-29 tier 1 treats a live-pid lock as live only if a file changed in the last 30 min (LOCK_LIVE_MIN); tests in tests/repo/disk-guard-tick-tiers.test.ts.
