---
status: done
added: 2026-12-08
priority: low
---

# Efficiency 2026-11-22: leftovers

Source: [efficiency-2026-11-22](../done/efficiency-2026-11-22.md), status check 2026-12-08. Blocker for all slices: each touches the gate or nightly pipeline (tools/ci/gate*.ts, e2e-route.ts, nightly-status.ts) or a shared coordinator rules file, so the coordinator decides and no sim slot is needed.

Open slices (item numbers from the review):
- 4: router guard that warns on a full or flake PC submit that could run past 23:00 (tools/ci/e2e-route.ts, plus a test). DONE: late-submit warn merged as e2e-route-late-submit-warn (`lateSubmitWarning` in tools/ci/e2e-route.ts).
- 6: morning report: playwright run time vs submit-to-collect, and a stale needs-human line after a later green night (tools/ci/nightly-status.ts). DONE: shipped in f7dfa0f3c (tests/repo/nightly-status-run-time.test.ts).
- 8: worktree and branch cleanup: 222 worktrees and 744 branches today (coordinator; `git worktree remove` and `git branch -d` only, locked and unmerged ones stay).
- 9: add the "`git log --grep` before launching" rule to a .claude rules file (coordinator edits it, not a builder).
- 10: env switch for fewer seeds in gate:fast and gate:commit for the slow sim tests.
- 11: profile gpu-ctl-py and gpu-jobs-cli tests for fixed sleeps. DONE: shipped in 22b5f07bb (gpu-ctl-py) and 850403a65 (gpu-jobs-cli); see ideas/done/slow-test-gpu-ctl-py.md and slow-test-gpu-jobs-cli.md.
- 12: move combo-anchor and idle-aura logic checks down (see test-pyramid-shift-e2e-down).
- 13: record load average and overlapping gate count in `commit-<key>.json`. DONE: `load1` and `overlapGates` in gate-summary.json (tools/ci/gate-overlap.ts; ideas/done/efficiency-2026-11-22-leftovers-item13-gate-load.md).

**Closed 2026-12-09 (owner: brainstorm list must shrink):** dropped, not needed for the Dec 31 release (release-cut plan, DROP list). Reopen by moving back to ideas/brainstorm/.
