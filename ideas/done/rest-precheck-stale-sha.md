---
status: done
priority: medium
added: 2026-12-12
---

# Weekly rest run precheck reports a 10-day-old sha

## Problem

`slo:check` printed "MISSED weekly rest run: not-run (precheck failed at c7e7fa5)" on 2026-12-12 and c7e7fa5 (2026-12-02) looked 10 days stale.
Cause (b), not a sha-picking bug: tte-gate/rest/nightly-status.json was written 2026-12-06 10:00 MST, the Sunday slot. Main really was at c7e7fa5 then
(first-parent log: no merge between 2026-12-02 09:32 and 2026-12-07 21:25), and gate:commit failed there (stop-agent-pool-hook.test.ts, deleted later).
So the precheck chose the tip correctly; slo:check re-reports that genuine miss until the 2026-12-13 slot, without saying the record is a week old.

## Proposed fix

slo-logic.ts restFinding: the not-run cause names the slot date of the record. Next Sunday 10:00 the submit uses the then tip (or a fresh PC green), not c7e7fa5.

## Test

tests/repo/slo-logic.test.ts "a not-run rest cause dates the record" (fails before: no date in the cause).

## Outcome

No stale sha; the record is from the 12-06 slot (wording fixed in slo-logic.ts, aa6726e80).
