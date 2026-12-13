---
slug: spawn-timeout-rest-2
added: 2026-12-13
status: done
priority: low
---
# spawn-timeout-rest-2

Added `timeout` (60_000, or 120_000 for pnpm/tsx/vitest children) to every unbounded spawn call in 13 tests/repo files and removed them from LEGACY_OFFENDERS in tests/repo/spawn-timeout-guard.test.ts.
