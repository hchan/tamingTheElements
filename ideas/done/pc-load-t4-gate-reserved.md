---
status: done
added: 2026-12-01
---

# Reserved PC gate path, guard order and job key

## Problem

Non-reserved PC jobs and the pc-gate job shared the same load wait, so a due gate submit could be held back at high Mac load.

## Proposed fix

Non-reserved jobs now wait for load and RAM before taking the lane lock, the pc-gate job skips the load wait and marks unit.gate-pending, and job.sh carries a tte-key header (tools/ci/pc-job.ts, pc-gate.ts, pc-gate-real.ts, pc-snapshot.ts).

## Test

tests/repo/pc-job-gate.test.ts (new cases) and tests/repo/pc-gate-load-skip.test.ts.
