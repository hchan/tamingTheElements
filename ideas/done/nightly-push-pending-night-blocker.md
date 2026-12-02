---
status: done
added: 2026-12-02
---

# nightly-push: name a still-running full run in the early-exit blocker

## Problem

With nightly-full-run-overlaps-fix-slot, a full run still executing at the 02:00 retry cutoff stays `pending` ("still running at ..., not cancelled"). In `nightly-fix.ts collect-and-fix` the fix loop then ends without a status and `recordEarlyExit` (nightly-push.ts, frozen until after the 02:00 push) writes "fix loop ended without a status and no clean run could be pushed", hiding the real cause.

## Proposed fix

After the freeze lifts, let `recordEarlyExit` (or `pushRoute`) take the pending status reason as the blocker text ("full run <id> still executing"), and make `pushRoute` return a no-push route for a pending status explicitly.

## Test

tests/repo: a pending status with a "still running" reason yields that reason in nightly-push-status.json.
