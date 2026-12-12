---
status: done
priority: high
added: 2026-12-12
---

# stop-agent-pool hook test depends on the host's real load or battery

## Problem

The gate:commit precheck at c7e7fa5 (2026-12-02) failed on `tests/repo/stop-agent-pool-hook.test.ts > never blocks when load1 >= 27 or battery < 10%` (expected 2 to be +0), a suspected leak of the host's real load, battery or time into the hook run.

## Proposed fix

Nothing to change: the test file no longer exists on main. Commit 547c262f6 (2026-12-09, remove-flaky-tests) deleted it together with coord-state and red-notices tests, because all three failed under load. The red is stale (c7e7fa5 is a 10-day-old commit). If a hook test is reintroduced, it must stub load and battery through the hook's env overrides and never read the host.

## Test

Verified on main: `git grep "load1 >= 27" -- tests` finds nothing, and `ls tests/repo/stop-agent-pool-hook.test.ts` fails. No new test needed.
