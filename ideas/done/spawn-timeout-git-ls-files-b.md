---
status: done
priority: low
added: 2026-12-13
---

# Spawn timeouts: git ls-files scanner tests (b)

Added `timeout: 30_000` (60_000 for the two calls in `no-stray-backup-files.test.ts`) to the git calls in 12 tests/repo scanner
tests and removed them from `LEGACY_OFFENDERS` in `tests/repo/spawn-timeout-guard.test.ts`. The guard failed naming five files
(the others share a call shape the guard already counted) before the timeouts and passes after.
