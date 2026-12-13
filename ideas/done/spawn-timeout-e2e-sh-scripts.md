---
status: done
added: 2026-12-13
priority: low
---

# Spawn timeouts: e2e-* and sh-* script tests

Added `timeout: 60_000` to every unbounded spawn call in 10 `tests/repo/e2e-*` tests and 3 `sh-*` script tests
(sh-assets-scripts-argv, sh-scripts-hardening, sh-sim-scripts-argv) and removed their entries from LEGACY_OFFENDERS in
`spawn-timeout-guard.test.ts`. No assertion changes.
