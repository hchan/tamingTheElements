---
status: done
added: 2026-12-13
priority: low
---

# Spawn timeouts: rest slice 3

Added `timeout` (60_000, or 120_000 for corepack/tsx runs) to every spawn call in 13 tests/repo files (git-quotepath through
merge-queue-stale-fork) and removed them from LEGACY_OFFENDERS in spawn-timeout-guard.test.ts. Red-first: entries removed, guard failed, timeouts added, guard passes.
