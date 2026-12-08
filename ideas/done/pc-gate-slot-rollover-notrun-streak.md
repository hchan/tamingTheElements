---
status: done
added: 2026-12-01
---

# pc-gate: slot-rollover cancel must not bump notRunStreak

## Problem

A stale gate job cancelled at slot rollover records a not-run, which bumps `notRunStreak`. A cancel caused by the rollover is not a gate failure and should not count toward the streak.

## Proposed fix

Record the rollover cancel with a distinct reason and skip it when counting `notRunStreak`.

## Test

pc-gate unit test: a rollover-cancelled job leaves `notRunStreak` unchanged; a genuine not-run still bumps it (fails without the change).
