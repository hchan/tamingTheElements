---
status: done
priority: medium
added: 2026-12-12
---

# Unit tests for pc-gate-alarms

## Problem

tools/ci/pc-gate-alarms.ts (emitNotices, emitMissedAlarm, missedUnknownLine, emitSloBreaches, emitStalledAlarms) had no direct unit tests.

## Proposed fix

Add tests/repo/pc-gate-alarms.test.ts with injected clocks and paths, fixtures under .scratch/. No source change was needed; no bug found.

## Test

tests/repo/pc-gate-alarms.test.ts (41 tests, every branch of the five functions).
