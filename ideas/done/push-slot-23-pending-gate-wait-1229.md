---
status: done
class: bug
added: 2026-12-29
priority: high
sim: no
---
# Push slot 23 waits out a pending PC gate (push-slot-23-pending-gate-wait-1229)

Night of 2026-12-29: the 23:00 push slot ran at 23:14 and did not push ("PC gate is not green at 907ce4d (state pending at 907ce4d); PC green 6cde873 is already on origin"). The gate job for that sha started 23:05 and passed at 23:23. The slot only waited for the precheck row, never for a gate job still running at the same sha, and nothing collected the finished job.

## Outcome
- Slot 23, with tonight's precheck passed at sha S, the gate `pending` at S and no usable PC-green fallback, waits out the rest of its 100 min cap (`wait-until.sh`, at most two 1 h chunks). Each probe (`tools/ci/push-slot-pc-wait.ts`) collects the finished job under the tick lease; it never submits or cancels, and a timed-out job is recorded not-run without a requeue. Red, not-run or timeout refuses with the gate state and the minutes waited; a fix-loop lock taken during the wait skips. Push mechanics are unchanged.
- Test: `tests/repo/push-slot-pc-wait.test.ts`.
- Also fixed: the precheck wait was really 60 min, because `wait-until.sh` clamps one call to 1 h. The slot now repeats the call until `PRECHECK_WAIT_MAX_MS` (100 min) is used up. Tests: `tests/repo/push-slot.test.ts`, `push-slot-23-fallback.test.ts`, `push-slot-precheck-checked.test.ts`.
