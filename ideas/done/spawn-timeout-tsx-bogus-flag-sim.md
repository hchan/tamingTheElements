---
status: done
priority: low
added: 2026-12-13
---

# Spawn timeouts: tsx bad-flag sim and gen CLI tests

Added `timeout: 60_000` to the spawn calls in 13 tests/repo tests that pass a bad flag to a tools/sim or tools/gen CLI via tsx,
and removed them from `LEGACY_OFFENDERS` in `tests/repo/spawn-timeout-guard.test.ts`. No assertion changed. The guard failed
naming the 13 files with the entries removed and passes after the timeouts.
