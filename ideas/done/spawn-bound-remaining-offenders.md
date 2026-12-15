---
status: done
priority: medium
added: 2026-12-15
Sim: no
---

# Bound the remaining async spawn offenders

Add `timeout:` or `spawn-timeout-ok` to the last unbounded spawn calls in tests/repo (browser-slot, cpu-slot-settles, disk-guard-tick-tiers, e2e-server, merge-queue-busy) and empty ASYNC_OFFENDERS in spawn-timeout-guard.test.ts.
