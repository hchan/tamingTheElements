---
status: done
priority: low
added: 2026-12-13
---

# Spawn timeouts: git ls-files scanner tests (a)

Added `timeout: 30_000` to the git ls-files calls in 12 tests/repo scanner tests and removed them from `LEGACY_OFFENDERS` in
`tests/repo/spawn-timeout-guard.test.ts`. The guard failed naming the 12 files before the timeouts and passes after.
