---
status: done
added: 2026-12-02
---
# Nightly not pushed 2026-12-02: push status named an old green sha, not tonight's red run

## Problem
Measured 02:07: `nightly:diagnose` exit 20. The night's full run was at 2d88847 and finished red (5 reds). The 02:00 job then
found the status "stale or not collected by this run" (tools/ci/nightly-fix-prep.ts:93, by design: the status finished before the job's `notBefore`),
ran `pushLastGreen` (tools/ci/nightly-fix.ts:169) and `secondChancePick` picked the last green history run 396f450 (5 days old, already in origin/main).
tools/ci/nightly-push-history.ts (old lines 150-156) kept a run already contained in origin/main as `last-green`, so `pushCleanNight`
wrote the push status with `sha: 396f450` and blockers "tested commit older than origin/main", "nothing to push", "6046 untested commits".
Tonight's sha and red verdict were not in the push status, which read like the night had tested the 5-day-old sha. Cause line:
tools/ci/nightly-push-history.ts:150-156 (staleBehind run treated as pushable). The nightly-target.ts fallback was not involved (the run was on the PC lastGreen 2d88847).

## Proposed fix
A last green run already inside origin/main is classified `stale` (staleBehind) and `pushLastGreen` refuses with tonight's sha and verdict and the
reason "no fresh target: ..." (tools/ci/nightly-push.ts), which diagnose and slo:check already read from the push status.

## Test
tests/repo/nightly-push.test.ts: "a last green run already inside origin/main is no target": fails without the change (status sha is the old green sha).

Open: the 5 spec reds themselves and router exit 99 at the 02:00 rerun belong to other builders.
