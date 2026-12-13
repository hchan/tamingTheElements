---
status: done
sim: no
size: S
added: 2026-12-01
---
# PC gate: clock-hour cadence

Replaced the rolling 60-min gap in `tools/ci/pc-gate-logic.ts` `decide` with a clock-hour rule: a new gate:commit may be submitted only when `lastSubmitAt` is before the start of the current local clock hour and at least 30 min ago (`GATE_MIN_GAP_MS`). Red, not-run and unreachable still bypass it. At most one gate per hour; a missed hour is caught up by one run, never two.

Tests: `tests/repo/pc-gate-cadence.test.ts` (09:27 -> 10:00 yes / 09:55 no; 10:50 -> 11:05 no / 11:20 yes; missed hours -> one submit at 09:05). The old "gap is 60 min" assertion was the only one pinning the rolling gap and was changed to 30 min.
