---
status: done
added: 2026-12-15
sim: no
size: S
priority: medium
---

# Bound spawn timeouts in lease and ledger tests

Add `timeout: 60_000` to the async spawn calls in tests/repo/coord-state-lease.test.ts and run-ledger.test.ts and drop both from ASYNC_OFFENDERS in spawn-timeout-guard.test.ts.
