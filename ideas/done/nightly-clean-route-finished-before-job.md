---
status: done
priority: high
added: 2026-12-08
---
# Clean push route refuses a green full run that finished before the 02:00 job
Goal: the 23:00 full run finishes ~00:30, before the 02:00 job, so `statusUsable(st, now, notBefore=job start)` (tools/ci/nightly-fix.ts:167, nightly-fix-logic-schedule.ts:44) is false and the second-chance route skips tonight's own sha (nightly-push-history.ts:40): origin/main never moves (stuck since Dec 2). Dec 8 evidence: d5c4fba green 386/386 at 07:28Z, job at 09:00Z, `NOT PUSHED: no fresh target`.
Fix: replace notBefore with "this night's run" (status startedAt after the previous 23:00 submit slot), keep rejecting an earlier night's status. Test: a green status finished at 00:30 with a 02:00 job start is usable; one from the previous day is not. Files: tools/ci/nightly-fix.ts, nightly-fix-logic-schedule.ts, tests/repo. Not nightly-push.ts (wording branch in flight). Unverified: whether the watch job collected the status before 02:00.
