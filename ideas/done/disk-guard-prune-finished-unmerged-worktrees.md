---
status: done
added: 2026-11-29
sim: no
size: S
---

# Disk guard: prune node_modules of finished unmerged worktrees

Measured 2026-11-29: 481 worktrees, the 8 largest 1.2-2.4 GB each, several belonging to finished builders whose branches are not merged, so the guard (merged, clean, idle only) keeps them while free space fell to 1.2 GB. Add a tier that lists finished-but-unmerged worktrees by size and removes only their node_modules and test-results/playwright-report (never source or commits). Test with a fixture worktree. Files: tools/ci/disk-guard.sh.
