---
status: done
added: 2026-12-02
---

# Full e2e run still running at the 05:00 fix slot

## Problem

The full lane hard cap is 7 h, so a 23:00 run can still execute at 02:00 (collect) and 05:00 (fix slot). Before this change:
- 02:00 `collect-and-fix`: the attach blocks until the job ends (no timeout, lock held). If the attach instead exits 94/95 until the 04:30 retry cutoff, the status was left `not-run` "PC unreachable" although the job still ran.
- 05:00 slot (`nightly-diagnose-slot.ts`): saw `not-run`/`pending`, wrote NO VERDICT and never collected a run that finished after 02:00. No second job was submitted by either slot (the slot skips the fix loop on pending; submit runs only at 23:00).

## Proposed fix

Done: `stillRunningStatus` (nightly-status.ts) keeps the night `pending` with the job id and a "still running ... not cancelled" reason when the retry cutoff is hit; the 05:00 slot collects a pending run (bounded 60 min, SIGKILL never cancels the PC job, skipped while the 02:00 job holds the lock) and then treats a finished run as tonight's result, else NO VERDICT "still executing, no second run submitted".

## Test

tests/repo/nightly-full-run-overlaps-fix-slot.test.ts.
