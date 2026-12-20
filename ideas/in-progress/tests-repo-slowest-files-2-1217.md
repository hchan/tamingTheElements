---
status: in-progress
added: 2026-12-17
priority: low
---

# Speed up the next slow tests/repo files (round 2)

Test files only, assertions unchanged. Each file timed alone with `corepack pnpm exec vitest run <file>`.

| File | Before | After | Cause and fix |
| --- | --- | --- | --- |
| tests/repo/pc-job-tested-sha.test.ts | 35.1 s | 2.4 s | The no-status.json job made `ctl.sh follow` wait `TTE_LOST_POLLS` (default 100 x 0.3 s) before declaring the job lost; the test sets `TTE_LOST_POLLS=2` (same lost path). |
| tests/repo/pool-queue-depth.test.ts | 33.0 s | 2.9 s | `showCoord` default `unfinished`/`isAncestor` scanned every real worktree (about 30 s); the depth-line test injects both (the cpu-slot assertion is unchanged). |
| tests/repo/worktree-prune.test.ts | 27.2 s | 12.6 s | Each `run()` shelled out to a machine-wide `lsof -a -d cwd` (about 0.6 s); a PATH shim prints the same `-Fn` format for this process only (no fixture relies on a busy cwd). One template repo copied per test instead of init+commit. |
| tests/repo/disk-guard-tick-tiers.test.ts | 30.6 s | 16.6 s | `run_body` polled with `sleep 1` per tier; new `DISK_GUARD_POLL_SEC` knob (default 1, unchanged) set to 0.1 by `hermetic()`. The lock test's `DISK_GUARD_TIER_SEC` is 600 so its stall outlasts the faster polls. |
| tests/repo/disk-guard-exit-status.test.ts | 25.5 s | 10.0 s | Same knob; stall-limit tests count polls, so their assertions hold. Added a case pinning the default `sleep "${DISK_GUARD_POLL_SEC:-1}"`. |
| tests/repo/disk-guard-prune-tier1.test.ts | 25.7 s | 10.8 s | Same knob. |

## Remaining candidates
- Open: nightly-fix-land-real-git measured at NLF s (real git; left unchanged). The disk-guard files still spend about 10 s on real `lsof`/`ps` snapshots per case.
- worktree-prune.test.ts still spends about 0.4 s per case on git spawns (`worktree add`, `age` via find).

Open 2026-12-19: remaining candidates not done: disk-guard-tick-tiers, disk-guard-exit-status, disk-guard-prune-tier1 (needs DISK_GUARD_POLL_SEC knob), nightly-fix-land-real-git unexamined.
