---
status: done
added: 2026-11-30
sim: no
size: S
---

# disk-guard prune tier 1 test flake (find -mmin -0 race)

`tests/repo/disk-guard-prune-tier1.test.ts` case "tier 1 calls worktree:prune..." failed about 3 of 10 runs (measured: 3/10 before, 0/10 after) with "tier 1 left the merged worktree".

Root cause: the test runs disk-guard with `IDLE_MIN=0`, and `idle()` in `tools/ci/disk-guard.sh` uses `find <wt> -mmin -0`. BSD find on macOS still matches a file or directory touched in the last moments, so the freshly created worktree looked non-idle and tier 1 silently skipped it (no message). Production uses `IDLE_MIN=60`, so the script is fine.

Fix: `mk()` in the test backdates the new worktree's files by 10 minutes. Follow-up (not done): tier 1 skips a non-idle worktree without printing why; a `skip not idle` line would have made this a one-minute diagnosis.
