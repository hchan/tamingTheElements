---
status: done
added: 2026-11-29
sim: no
size: S
---

# Disk-guard wrapper in repo

`~/claudetmp/disk-guard.sh` still execs `disk-guard-v2.sh`. Make the coordinator tick call `tools/ci/disk-guard.sh` from the repo so the guard is versioned and tested.

## Progress

- 2026-11-29: the coordinator tick calls `sh tools/ci/disk-guard-tick.sh` (wraps `sh tools/ci/disk-guard.sh`, mode go, tier 1 at 120 GB); no ~/claudetmp script involved.
- Failed actions now print `FAILED: <what> (exit N): <git/rm error text>` (locked, dirty, unmerged show up as git says them), plus a `note: ... is locked` line before a locked worktree removal. Test: tests/repo/disk-guard-log.test.ts ("failure reasons"); `disk-guard.sh try <desc> <cmd...>` is its hook.
