---
status: done
added: 2026-11-27
---

# Check wall0 gate timer move

Goal: wt-long-tools14 moved the wall0 gate timer earlier; confirm it is intended.
Next step: diff the branch in tools/ci, check gate timing and wall0 behaviour, then accept or revert.
Files: tools/ci gate. Size S. Sim-blocked: no. Shared files: tools/ci/gate.ts.

**What shipped:** accepted the move, no code change. Checked `wt-long-tools14` commit `d02e2418` (unmerged on main): in `runCommit` the `wall0` timer now starts before the `--hook` stamp/tree guards (`recentCommitStamps` and `hookMayRunT1`, sync file reads of a few ms) instead of after them. The `totalSec` span still covers the concurrent and sequential T1 steps; the only extra time is those guard reads, and the hook path returns before `totalSec` is used when it fails. Non-hook runs are unchanged. Nothing to revert; the branch can merge as-is.
