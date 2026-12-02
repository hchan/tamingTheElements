---
status: done
added: 2026-12-02
---

# pool:check --claim --wait still exits 19

## Problem

`WAIT_CAP_MS` in tools/ci/pool-claim-wait.ts was 90 s while pacing retry delays are at least 1 min (often 4-5), so the wait slept 90 s, retried once and gave up with exit 19; the claim was never recorded.

## Fix

Cap raised to 10 min (600 s); on giving up, a clear stderr line says the claim was NOT recorded. Heartbeat unchanged (30 s).

## Test

tests/repo/pool-claim-wait.test.ts: pacing clearing after 4 min on a fake clock gives exit 0 and one claim; never clearing gives exit 19 after 600 s. Both fail on main's pool-claim-wait.ts.
