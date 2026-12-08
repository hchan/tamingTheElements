---
status: done
added: 2026-11-29
---

# Disk guard tests and builders never run a real prune

## Goal

Incident cleanup-c-guard-80: a test or builder ran `disk-guard-90pct.sh` for real and pruned worktrees. Make the scripts default to a dry run whenever `DISK_GUARD_DRY_RUN` is set, and make every disk-guard test set it (or assert it is set) so a missing guard fails the test instead of deleting anything.

## Files

- `tools/ci/disk-guard.sh`, `tools/ci/disk-guard-90pct.sh`, `tools/ci/disk-guard-tick.sh`
- `tests/repo/disk-guard-*.test.ts` (shared helper that sets the env and asserts it)

## Acceptance

- With `DISK_GUARD_DRY_RUN=1` no script removes a worktree or branch (test counts `git worktree list` before and after in a fixture repo).
- A repo test fails if any `disk-guard-*.test.ts` spawns a script without the env guard.
