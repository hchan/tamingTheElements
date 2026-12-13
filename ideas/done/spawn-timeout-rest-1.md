---
status: done
added: 2026-12-13
priority: low
---

# Spawn timeouts, rest slice 1

Added `timeout` (60_000 or 120_000 for tsx/corepack scripts) to every spawn call in 13 tests/repo files (auto-queue-chain-read-candidates through claude-prompt-script-refs) and removed them from LEGACY_OFFENDERS in spawn-timeout-guard.test.ts.
