---
status: done
priority: high
added: 2026-12-23
---

# Full e2e lane runs alone on the PC

## Problem

Two PC unit gate:commit runs overlapped the whole 1692962 nightly (+7.3 min Playwright, 7.1 min setup before the first test) and the known-red notes blame overlap for load flakes. Files: tools/ci/pc-lane-concurrency.ts, tests/repo/pc-lane-concurrency.test.ts.

## Proposed fix

While a full-lane e2e job holds its lock, admit (and its shell copy ADMIT_SH) refuses short and unit jobs, the hourly gate included. Coordinator decision: accept builders waiting up to about 18 min; partly reverses pc-lane-concurrency-1220.

## Test

Admit table row: full lane held means no admit. Acceptance: the next on-demand full run shows no overlapping PC jobs in runs.jsonl.

## Outcome

Done 2026-12-23. `admit` (and ADMIT_SH, new 9th arg FULL_HELD; tte_view reads locks/full.lock) refuses every short and unit job with "full lane held" while the full lane lock is held; the reserved hourly gate loop in tools/ci/pc-job.ts also waits for locks/full.lock (inside its existing 20 min guard, about 18 min then exit 95). This partly reverses pc-lane-concurrency-1220 (short/unit beside a full run). Test: tests/repo/pc-lane-concurrency.test.ts (admit row "refuses every short and unit job while the full lane is held", the ADMIT_SH grid, the reserved-gate row). Rollback: .claude/pc-lanes-serial.on.
