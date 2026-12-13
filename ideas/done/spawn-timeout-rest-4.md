---
status: done
added: 2026-12-13
priority: low
---

# Spawn timeouts: mq-* and nightly-* tests

Added `timeout` (60_000 for git calls, 120_000 for tsx/corepack/script runs) to every spawn call in 13 `tests/repo/mq-*` and
`nightly-*` test files and removed their entries from LEGACY_OFFENDERS in `spawn-timeout-guard.test.ts`. No assertion changes.
