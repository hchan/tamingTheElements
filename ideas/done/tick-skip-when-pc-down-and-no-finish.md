---
status: done
added: 2026-11-30
sim: no
size: S
---

# tick-skip-when-pc-down-and-no-finish

## Goal

The coordinator tick skips pgrep, pc:gate and git fetch when load1 >= 28 (they stalled past 120 s at load 59).

## Files

The coordinator tick helper under tools/ci, plus a test.

## Acceptance

At load1 >= 28 the tick skips those calls and states why; below it behaviour is unchanged. `gate:fast` green.
