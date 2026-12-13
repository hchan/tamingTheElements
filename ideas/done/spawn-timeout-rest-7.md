---
status: done
added: 2026-12-13
priority: low
---

# Spawn timeouts: rest slice 7

Added `timeout` (60_000; 120_000 for the playwright list in smoke-budget) to every spawn call in 13 tests/repo files (push-alarm-hook through
touched-specs-quotepath) and removed them from LEGACY_OFFENDERS in spawn-timeout-guard.test.ts. Red-first: entries removed, guard failed, timeouts added, guard passes.
