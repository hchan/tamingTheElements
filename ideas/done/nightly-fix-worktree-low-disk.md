---
status: done
added: 2026-11-29
---
# Nightly fix: "could not prepare the fix worktree" on a near-full disk

Night of 2026-11-28/29: `nightly:status` said `NOT PUSHED: could not prepare the fix worktree` (red-unfixed for c4cabb0 at 07:54Z). Free disk was 12-16 GB at the time (each worktree is about 1.1 GB, 460+ registered).
The two reds it was meant to fix (responsive, weather-d5-help) were already fixed on main by day builders.

Do:
- Before creating the fix worktree, run `tools/ci/disk-guard.sh`; if still under the floor, record `blocked: disk` (not the generic message) in the status file.
- Reuse one fix worktree across nights instead of creating a new one.
- Test: a fake low-disk probe makes the job report `blocked: disk`.

Also still owed: a fresh green full e2e of main (the last one, at c4cabb0, was red).
Progress (nightly-fix-worktree-low-disk): disk gate and `blocked: disk` done with tests (tools/ci/nightly-fix-loop.ts). Still open: reuse one fix worktree across nights (prep still removes and re-adds).

Progress (2026-11-29, stale sweep): reuse of one fix worktree shipped (d0368cbad, merge 4c60ce9ec). The fresh green full e2e of main is a nightly outcome, tracked by nightly-not-pushed-2026-11-29.
