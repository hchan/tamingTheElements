---
status: done
added: 2026-12-01
source: coordinator
---

# launchd jobs write beats (HIGH, detection)

files: tools/ci/nightly-install.ts, tools/ci/launchd/*.plist.tmpl (+template), tests/repo/nightly-install*.test.ts

goal: tools/ci/launchd/tte-run.sh (129bdc778) writes .git/tte-gate/beats/<label>.json but no plist runs through it ("wiring is a later WP", never filed). detect:tick therefore reports job-stale for pc-gate-tick, nightly-e2e-watch, redmain-fix-tick, disk-guard on every tick although their logs are fresh (22:05-22:17). A permanent false red hides real stale jobs. Wrap each interval job's ProgramArguments in tte-run.sh --label <label> --timeout <sec> -- <cmd>.

test: generated plists for the 4 interval jobs invoke tte-run.sh with their label; fails today.

acceptance: after nightly:install, beats dir fills and detect:tick drops the 4 job-stale reds.
