---
status: done
added: 2026-12-13
priority: low
---

# Spawn timeouts: disk-guard tests

Added `timeout` (120_000 for disk-guard scripts, 60_000 for chmod/touch/cat) to every spawn call in 12 hermetic
`tests/repo/disk-guard-*.test.ts` files and removed their entries from LEGACY_OFFENDERS in `spawn-timeout-guard.test.ts`.
No assertion changes.
