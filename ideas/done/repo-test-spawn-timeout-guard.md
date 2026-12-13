---
status: done
added: 2026-12-13
priority: low
---

# Guard: tests/repo spawn calls need a timeout

Not a duplicate: `test-timeout-floor` and `no-low-test-timeouts` police per-test timeouts below the global one, not child-process
timeouts. New `tests/repo/spawn-timeout-guard.test.ts` fails when a spawnSync/execFileSync/execSync call in tests/repo has no
`timeout` option (or one at or above TEST_TIMEOUT_MS). Fixture-string unit checks prove the detector.

## Findings

- 212 files already have unbounded spawn calls; they are an explicit allowlist (file -> call count) in the test, so it is green now
  and blocks new ones. Offenders were not edited (out of scope); shrink the list by adding `timeout:` per file.
- A call with options built elsewhere can carry a `spawn-timeout-ok: <why>` comment inside the call.
- Async `spawn`/`execFile` are not covered (none matched the sync-only pattern; extend if used).
