---
status: done
added: 2026-12-24
priority: medium
sim: no
size: S
class: bug
---

# mq-unverified-goes-to-pc-1224

## Problem

2026-12-24, merge dc0814ad3: the post-merge whole-project `tests/repo` run hit its 900 s cap twice at Mac load1 of about 28. The merge queue was blocked for 30 minutes, the merge stayed as `UNVERIFIED repo tests:` and nothing followed up by itself.

## Fix

- When the first run hits the cap and load1 is at or above `CHEAP_CHECK_LOAD_CAP`, do not retry. At lower load keep the single retry.
- Record each UNVERIFIED merge beside the PC gate state. The next `pc:gate tick` submits a `gate:commit` even inside the once-per-clock-hour limit; only a PC gate pass that contains the merge clears the record; `pc:gate status` prints one line while it is open.

Threshold: `CHEAP_CHECK_LOAD_CAP` (28, `tools/ci/merge-queue-pure.ts`) is the load at which the merge queue itself already waits before running a check, and it equals `LOAD_SKIP` of the PC gate. It is twice the core count, so the killed run's own workers (at most about one per core in load1) cannot reach it alone. A lower line such as `PACING_LOW_LOAD` (20) could be tripped by the run itself plus light other work.

## Test

`tests/repo/merge-queue-repo-guard.test.ts`, `tests/repo/pc-gate-unverified.test.ts`.

## Outcome

Both parts built. `tools/ci/merge-queue-repo-guard.ts` skips the retry after a timeout at load1 28 or more and records every unverified merge; `tools/ci/repo-unverified.ts` keeps one file per merge sha under `tte-gate/repo-unverified/`; `pc:gate tick` submits past the clock-hour limit while such a merge is on main and removes the record only on a covering PC gate pass; `pc:gate status` prints one line meanwhile. Part 2 did not exist before (only a log line and a ready.md note). Tests: `tests/repo/merge-queue-repo-guard.test.ts`, `tests/repo/pc-gate-unverified.test.ts`. Not exercised live: no `merge:queue` or `pc:gate tick` run.
