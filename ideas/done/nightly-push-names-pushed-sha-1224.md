---
status: done
priority: medium
class: bug
added: 2026-12-24
sim: no
size: S
---

# The nightly push report names the commit that was really pushed

## Problem
On 2026-12-24 at 02:20 the job pushed `939126ce1` (gate:commit green), because the newest full e2e run, `cc8b603`, was already on
origin/main. The log said "pushed main (tested commit)" and "85 untested commit(s) on main stayed local", and `nightly:status` said
"PUSHED cc8b603". All three were wrong: those 85 commits went out without a full e2e run.

## Outcome
2026-12-24. When the pushed sha differs from the e2e-tested one, the log and `nightly:status` name the pushed sha and count the commits
that went out without a full e2e run. Which commit is pushed is unchanged. Tests: tests/repo/nightly-push-status.test.ts and
tests/repo/nightly-fix-logic-report.test.ts (the new cases fail on the old code).
