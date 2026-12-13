---
status: done
added: 2026-12-13
sim: no
size: S
priority: medium
---

# Disk guard: honest exit status

`tools/ci/disk-guard.sh` always exited 0, so coord-tick (which reads the exit of `disk-guard-tick.sh`) never showed red for a failed reclaim.

Done: in go mode the script exits 1 when an action FAILED (`act`), a tier stalled, a `worktree:prune` round after round 1 failed, or free space after is still under FLOOR_GB (the floor check is off when free space is stubbed via DISK_GUARD_FREE_SEQ, unless DISK_GUARD_CHECK_FLOOR=1; tests stub low values on purpose). Dry, report, try and line modes stay 0. Counted in a per-run file so tier subshells are covered. Test: tests/repo/disk-guard-exit-status.test.ts.

Not done: on stall, `pkill -P` still kills only direct children of the tier subshell; killing the process group would also kill the script itself (same group in a non-interactive shell), so it needs setsid or job control and is left out of scope.
