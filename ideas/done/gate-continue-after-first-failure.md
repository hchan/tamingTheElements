---
status: done
added: 2026-12-02
---

# Gate continues after first failing stage

## Problem

The gate did not run the remaining stages after one stage failed, so a red run could not list every failure.

## Proposed fix

The PC gate job now passes --keep-going (tools/ci/gate.ts, gate-pure.ts, pc-job.ts); size:check is skipped as 'skipped: build failed' only when build failed; pc:gate status lists all failed stages (tools/ci/pc-gate-logic.ts).

## Test

tests/repo/gate-continue-after-failure.test.ts; tests/repo/pc-job-gate.test.ts updated.

## Closing

Done: merged to main in 8cecefc6c (Merge PC gate runs every stage after a failure).
