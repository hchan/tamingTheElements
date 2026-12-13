---
status: done
added: 2026-12-13
priority: low
---

# Spawn timeouts in the gate tests

Added `timeout` (60_000; 120_000 for the fallbacks selftest that runs a tsx script) to every spawn call in the twelve tests/repo gate-* test files and
removed them from LEGACY_OFFENDERS in tests/repo/spawn-timeout-guard.test.ts. No assertion changes; gate.ts untouched.
