---
status: idea
priority: high
added: 2026-12-12
---

# Weekly rest run missed 2026-12-12: cause and fix

## Problem

Cause: the Sunday 2026-12-06 10:00 rest submit ran (launchd jobs are all loaded and current, `nightly:install --check` ok) but its Mac `gate:commit` precheck at c7e7fa5 failed (tests/repo/stop-agent-pool-hook.test.ts, "SLO gate: slo-status.json is older than ..."), so the status was `not-run` ("precheck failed at c7e7fa5; not submitted") and the 14:00 collect printed "nothing to collect (not-run)". The SLO then reported it as "status not-run 6 h after the slot (not collected)", which hid the real reason. Main was green on the PC gate by the next week, but the weekly job has no retry.

## Proposed fix

Done in this branch: the SLO rest cause now names a `not-run` submit and carries the status `reason` (tools/ci/slo-logic.ts, slo-check.ts; test in tests/repo/slo-logic.test.ts).

Remaining: the rest submit has no retry after a failed precheck, so one red tip costs a whole week. Options: a Sunday late retry job (like PRECHECK_RETRY_JOBS) that runs `submit-retry --tier rest`, or target the PC-gate green for the rest tier. Needs a launchd job in tools/ci/nightly-install.ts and an install by the coordinator (`pnpm nightly:install`). The Dec 6 miss itself cannot be recovered except by running the rest tier by hand (not done here); the next slot is Sunday 2026-12-13 10:00.

## Test

tests/repo/slo-logic.test.ts "slo rest finding cause".
