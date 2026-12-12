---
status: done
priority: high
added: 2026-12-12
---

# Weekly rest run missed 2026-12-12: cause and fix

## Problem

Cause: the Sunday 2026-12-06 10:00 rest submit ran (launchd jobs are all loaded and current, `nightly:install --check` ok) but its Mac `gate:commit` precheck at c7e7fa5 failed (tests/repo/stop-agent-pool-hook.test.ts, "SLO gate: slo-status.json is older than ..."), so the status was `not-run` ("precheck failed at c7e7fa5; not submitted") and the 14:00 collect printed "nothing to collect (not-run)". The SLO then reported it as "status not-run 6 h after the slot (not collected)", which hid the real reason. Main was green on the PC gate by the next week, but the weekly job has no retry.

## Proposed fix

Done in this branch: the SLO rest cause now names a `not-run` submit and carries the status `reason` (tools/ci/slo-logic.ts, slo-check.ts; test in tests/repo/slo-logic.test.ts).

Done (branch rest-submit-retry): a Sunday 11:30 launchd job `dev.tte.nightly-e2e-weekly-rest-retry` (`WEEKLY_REST_RETRY_JOB` in tools/ci/nightly-install.ts) runs `submit-retry --tier rest`; the pure `decideRestRetry` (tools/ci/nightly-rest.ts) retries only a same-day `not-run` with a failed precheck and never after a real submit. The coordinator must run `pnpm nightly:install` to load it. Original gap: the rest submit had no retry after a failed precheck, so one red tip costs a whole week. Options: a Sunday late retry job (like PRECHECK_RETRY_JOBS) that runs `submit-retry --tier rest`, or target the PC-gate green for the rest tier. Needs a launchd job in tools/ci/nightly-install.ts and an install by the coordinator (`pnpm nightly:install`). The Dec 6 miss itself cannot be recovered except by running the rest tier by hand (not done here); the next slot is Sunday 2026-12-13 10:00.

## Test

tests/repo/nightly-rest-retry.test.ts (retry, already submitted, other week, job wiring), tests/repo/nightly-install-tier-args.test.ts.

Earlier test: 
tests/repo/slo-logic.test.ts "slo rest finding cause".
