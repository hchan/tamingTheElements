---
status: in-progress
added: 2026-12-14
priority: low
Sim: no
---

# spawn-timeout-legacy-disk-guard

Add `timeout:` to the 16 unbounded spawn calls in disk-guard-90pct, disk-guard-log and disk-guard-tick-tiers tests, then delete LEGACY_OFFENDERS from tests/repo/spawn-timeout-guard.test.ts.
