---
status: done
added: 2026-12-13
priority: medium
---

# play-local timeout test below the global floor

`tests/repo/play-local-timeout.test.ts` passed an explicit 25000 ms test timeout, below the global 240_000 ms, so
`tests/repo/test-timeout-floor.test.ts` failed. The argument is dropped; the test's own `spawnSync` timeout (18000 ms) still bounds the wait.
