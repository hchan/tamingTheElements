---
status: done
added: 2026-12-01
---

# The hourly gate goes silent for hours before anyone is told

## Problem

The only gate alarm was the missed-slot count (2 slots, i.e. 2 hours). `notRunStreak` never raised a line, a job stuck pending for most of an hour raised nothing, and a tick killed by the watchdog was invisible.

## Proposed fix

`emitStalledAlarms` (tools/ci/pc-gate.ts, called every tick before the early returns, and from the watchdog timer) writes `RED stage=stalled <reason>` to the notification log when notRunStreak >= 2, a job has been pending >= 50 min, or the clock is past :45 with no submit this slot while main is untested; plus `RED stage=watchdog` when the watchdog fired. Deduped once per condition per slot via `stalledKeys` in the stored status. No macOS banners.

## Test

tests/repo/pc-gate-early-alarm.test.ts: streak 2, pending 51 min, :46 without submit each give exactly one line; a second tick in the slot adds none; the watchdog line is written once.
