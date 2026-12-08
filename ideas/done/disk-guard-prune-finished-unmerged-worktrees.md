---
status: done
added: 2026-11-29
sim: no
size: S
---

# Disk guard: prune node_modules of finished unmerged worktrees

Measured 2026-11-29: 481 worktrees, the 8 largest 1.2-2.4 GB each, several belonging to finished builders whose branches are not merged, so the guard (merged, clean, idle only) keeps them while free space fell to 1.2 GB. Add a tier that lists finished-but-unmerged worktrees by size and removes only their node_modules and test-results/playwright-report (never source or commits). Test with a fixture worktree. Files: tools/ci/disk-guard.sh.

Note 2026-12-02 (c4-followups-1202): disk is still at 87% after the guard because finished, clean worktrees waiting on the post-07:00 merge keep their node_modules. Measured with du -sh: .claude/worktrees/agent-a003b817795a7e8ab is 1.0 GB, of which node_modules is 332 MB; other worktrees are about 704 MB. Proposal: also drop node_modules from finished, clean worktrees and let merge:queue run `corepack pnpm install --frozen-lockfile` at merge time. Test: fixture worktree; the guard removes node_modules but not source, and merge:queue restores it before its checks.
