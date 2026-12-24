---
status: done
priority: medium
added: 2026-12-23
---

# Bound the merge-queue full repo rerun

## Problem

Measured 2026-12-23: row `Merge narrow parent rerun in merge-queue repo guard` held the merge lock 43 min (SLO limit 20). Its diff touched a FULL_FALLBACK path (tools/ci/merge-queue-repo-guard.ts), so the whole `tests/repo` project ran under the lock (about 14 min per run, plus cpu-slot queueing); 25 rows waited.

## Proposed fix

A whole-project (no file selection) repo run in `repoTestsGuard` gets a wall-clock cap (`FULL_RUN_CAP_MS`, 900 s) via the spawn timeout. On timeout the merge is kept and a warn line is logged; the hourly PC `gate:commit` is the full check. Narrowed runs and the red comparison for normal rows are unchanged.

## Test

tests/repo/merge-queue-repo-guard.test.ts: `repoRunCapMs`, `runTimedOut` and a stubbed timed-out run returning no fresh reds.
