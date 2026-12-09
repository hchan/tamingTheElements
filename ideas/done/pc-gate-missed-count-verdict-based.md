---
status: done
added: 2026-12-01
---

# pc-gate MISSED alarm: count verdicts, not submissions

## Problem

The pc-gate MISSED alarm counts submissions, not verdicts, so a submitted job that never produced a verdict looks fine.

## Proposed fix

Switch the MISSED count to verdict-based, reusing slo-logic once it lands.

## Test

Unit test: submissions without verdicts raise MISSED; verdicts clear it (fails on the submission count).

## Result (2026-12-01)

New `tools/ci/gate-miss.ts` (`missedGateSlots`, wrapping slo-logic `gateMisses`) is the one count. `slo-check.ts`, `pc-greens.ts` (`missedHours`) and the pc-gate MISSED alarm (`emitMissedAlarm`, via `Deps.gateFacts`) all use it; the old submission-based `missedSlots` in pc-gate-logic and the any-verdict-in-hour count in pc-greens are gone. Only pass/red gate verdicts serve a slot. Tests: tests/repo/gate-miss-agree.test.ts, pc-gate-never-miss-two-hours.test.ts, pc-greens.test.ts. Note: pc:greens now reports the consecutive streak (as slo:check), not every gap hour of the day.
