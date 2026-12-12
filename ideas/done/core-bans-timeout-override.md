---
status: done
added: 2026-12-11
priority: high
sim: no
---

# core-bans 60 s test timeouts below the global

`tests/lint/core-bans.test.ts` pinned `}, 60_000)` on four tests, below `TEST_TIMEOUT_MS` (240 s), and timed out in a loaded PC gate run. Done: overrides deleted (commit 11e3a1e31) and guarded by `tests/repo/no-low-test-timeouts.test.ts` (LEGACY list shrinks only). Part of [process-pc-gate-unit-flakes](../brainstorm/process-pc-gate-unit-flakes.md) proposal 1.
