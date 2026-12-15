---
status: in-progress
added: 2026-12-15
sim: no
size: S
priority: medium
---

# PC gate early-alarm test: wait, do not sleep

The watchdog test in tests/repo/pc-gate-early-alarm.test.ts sleeps a fixed 120 ms after `void main(['tick'], d)` and then expects exit 124. Under Mac load the event loop can lag and the test goes red with no bug. Replace the sleep with `vi.waitFor` on `code === 124` (10 s bound); assertions unchanged.
