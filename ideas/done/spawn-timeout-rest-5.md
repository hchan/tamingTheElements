---
status: done
added: 2026-12-13
priority: low
---

# Spawn timeouts: rest slice 5

Added `timeout` (60_000, 120_000 for tsx/playwright runs) to every unbounded spawn call in 13 tests/repo tests
(no-dead-exported-types through pool-disk) and removed their entries from LEGACY_OFFENDERS in
`spawn-timeout-guard.test.ts`. No assertion changes. Note: no-low-test-timeouts is already red on main from other
slices' one-line `{ timeout: 60_000 }` options (disk-guard-*, e2e-server, gpu-ctl-py, pc-*, guard test line 126).
