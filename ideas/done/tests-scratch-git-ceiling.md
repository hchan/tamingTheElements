---
status: done
sim: no
size: S
added: 2026-12-08
---

# Tests under .scratch resolve git to the enclosing repo

Temp dirs under `.scratch/` without their own `git init` make git find the enclosing repo (190 worktrees); one coord-state test took about 24 s per call.
Survey the other tests in tests/repo that reach `git worktree list` / `status` / `rev-list` without stubbing, measure, and fix test-only.

## Finding (2026-12-08, measured)

Ran 136 tests in coord-state*, detect-tick, worktree-prune, rm-merged-worktrees-live, pc-runs-unseen, disk-guard-*, git-env-isolation,
clean-tree-test, changed-files (timeout 120 s, JSON reporter), 0 failures, none over 10.3 s, nothing near the 24 s coord-state case.
Slowest: disk-guard-finished-agents 10.2 s, disk-guard-tier6 8.0 s, disk-guard-prune-tier1 8.0 s, disk-guard-tick-tiers 6.4 s,
clean-tree-test 5.2 s. These build their own `git init` repos with real worktrees (setup cost, not enclosing-repo resolution).
disk-guard-keeps-fix-worktrees (3.8 s, no init) runs disk-guard.sh with `HOME=<scratch>`; the script uses `git -C $HOME/tamingTheElements`
(a missing dir), so it never reaches the enclosing repo. clean-tree-test deliberately adds a worktree of the real repo.
No other test reaches the enclosing repo's `worktree list`/`status`/`rev-list` unstubbed; no change and no shared helper needed.
Frozen-file tests (nightly-*, merge-queue*, coord-tick*, pool-check*) were not surveyed.
