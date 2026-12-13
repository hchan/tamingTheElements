---
status: done
added: 2026-12-13
priority: low
---

# Spawn timeouts: PC and gpu tool tests

Added `timeout: 60_000` (below TEST_TIMEOUT_MS) to every unbounded spawn call in 13 tests/repo files (pc-*, gpu-ctl-py,
gpu-queue-raw-client, pusher, push-main) and removed them from LEGACY_OFFENDERS in `spawn-timeout-guard.test.ts`.

## Findings

- No assertion changes; the tests stay hermetic (no remote contact).
