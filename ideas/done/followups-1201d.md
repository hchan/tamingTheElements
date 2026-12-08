---
status: done
added: 2026-12-01
---

# followups-1201d

## Problem

Follow-ups from the 2026-12-01 session were unfiled.

## Proposed fix

Filed in ideas/brainstorm: pool-check-next-slow, node-tz-cli-test-offset, pc-ram-reservation-measure.
Skipped: the slo-t3c-ctl-liveness and pool-next-skip-done stubs do not exist on main; both already shipped (c003051a5 "cmd_log reconciles before reading job state", aead5aaa3 "pool:check --next hides ideas with a done twin"), so nothing to fill in.
Moved back to brainstorm (no commits for 2 days): builder-checks-on-pc, e2e-queue-default-flip.

## Test

tests/repo/ideas-queue.test.ts.
