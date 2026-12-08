---
status: done
added: 2026-12-01
---

# Split tools/gpu-queue/client.ts

## Problem

`tools/gpu-queue/client.ts` is 343 lines and mixes transport (ssh calls, upload, poll loop) with pure helpers (poll and grace env parsing, exit-code mapping, lane and priority planning).

## Proposed fix

Move the pure chunk (`pollMsOf`, `graceMsOf`, `finalExit`, `FINAL`, `effectiveLane`, `submitPlan`, `RawLane`, `RawPriority` and the poll constants) into `tools/gpu-queue/client-pure.ts` and re-export every moved name from `client.ts`, so imports and existing tests stay unchanged. No behaviour change.

## Test

`tests/repo/gpu-client-plan.test.ts` covers the moved pure functions and the re-exports. Mutation check: break `submitPlan` and see it fail.
