---
status: done
added: 2026-12-01
sim: no
size: M
blocked-by: pc-gate-never-cancel-running, pc-gate-clock-hour
---

# PC gate: never stack a second job after a submit error

blocked-by: pc-gate-never-cancel-running, pc-gate-clock-hour

## Problem
When a submit errors or the PC is unreachable after the queue already accepted the job, the next tick submits again, so two gate jobs run for the same hour (observed: today 2 submits). The owner rule is at most one gate:commit per clock hour.

## Proposed change
- Store the `attemptId` in state before submitting.
- On submit error or unreachable, the next tick polls `raw-<attemptId>` first and adopts it if found.
- Drop the dead `hourly` field from the state.

## Test
Fake queue records the job, then submit throws: the next tick makes 0 new submits and adopts the job (today 2 submits).
