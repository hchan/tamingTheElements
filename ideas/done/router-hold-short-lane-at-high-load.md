---
status: done
added: 2026-11-30
---
# Router holds short-lane PC jobs at high PC load

Short-lane e2e jobs submitted while PC load was 26-45 (a full run and a unit job overlapping) died with exit 93 (job lost, no final status).
Guard in tools/ci/pc-decide.ts (`shortHold`): when the cached probe load1 exceeds `PC_SHORT_MAX_LOAD` (25) or the full lane is busy, the router waits (existing wait step, at most `PC_SHORT_HOLD_MAX_SEC`) before submitting; never the Mac.
Test: tests/repo/pc-decide-short-hold.test.ts.

Note: a busy full lane now costs a short job up to PC_SHORT_HOLD_MAX_SEC (600 s) of waiting before it is sent.
