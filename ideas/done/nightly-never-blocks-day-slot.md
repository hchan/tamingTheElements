---
status: done
added: 2026-12-02
---

# A daytime nightly retry blocks the hourly PC gate

## Problem

On 2026-12-01 10:00-13:07 the hourly gate logged "skip (nightly run pending)" because a daytime nightly retry (10:44-13:08) was pending. The hourly gate must come first by day.

## Proposed fix

`nightlyBlocksDay` in tools/ci/pc-gate-logic.ts: a nightly started after 07:00 local never blocks; an overnight one blocks until 07:00 + 60 min at most. Unknown start still blocks. Pure, time injected.

## Test

tests/repo/pc-gate-logic.test.ts: pending since 10:44, now 11:05 -> run; overnight pending, 07:30 -> skip, 08:01 -> run.
