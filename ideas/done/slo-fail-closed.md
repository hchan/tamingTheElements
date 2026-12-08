---
status: done
added: 2026-12-02
---

# SLO stops failing open: not-run nights, unpushed streaks, diagnose timeout

## Problem

The SLO check failed open. A night that was NOT PUSHED counted as one missed slot however many nights had passed, so the breach (2) and escalate (3) levels never fired. A nightly full e2e that ended `not-run` was not a miss at all. A `nightly:diagnose` that timed out (60 s) returned undefined and read as "not checked", which is ok.

## Proposed fix

In tools/ci/slo-check.ts and tools/ci/slo-logic.ts: count nights since origin/main last moved (`unpushedNights`) as the push stage's missed count; count consecutive `not-run` full nightly runs (`nightlyNotRunStreak`) as nightly misses; and map a diagnose timeout, signal or spawn failure to exit 22 (unknown), which is at least a warn and never ok.

## Test

tests/repo/slo-logic.test.ts: unpushed nights 2 is a breach and 3 escalates; a not-run night warns and two in a row breach; diagnose exit 22 is a warn. tests/repo/slo-check.test.ts: `--diagnose-exit 22` exits 30.
