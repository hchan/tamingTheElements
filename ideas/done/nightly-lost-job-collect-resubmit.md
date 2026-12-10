---
status: done
added: 2026-12-10
source: nightly-pc-job-lost-resubmit (open item: collect trigger)
sim: no
size: S
priority: medium
---

# Resubmit a lost PC job straight from collect

A collect that ended "PC job lost" after 01:15 was never retried, because submit-retry only runs at 00:15 and 01:15.

Done: at the end of `collect()` in tools/ci/nightly-e2e.ts, after the status is written, a lost result (`isJobLost`) runs the lost-job branch of `submitRetryOn` (probe, one resubmit per night, 07:00 deadline via `decideResubmit`) and prints its reason line. No launchd change.

Test: tests/repo/nightly-resubmit-collect.test.ts (lost with probe up gives one submit, a second gives none, probe down none, a non-lost collect none).
