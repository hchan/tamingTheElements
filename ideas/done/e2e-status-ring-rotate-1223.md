---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Rotate the status-ring e2e cases by UTC day

Owner priority: full e2e 15-30 min. tests/e2e/status-ring.spec.ts takes 458 s (12 tests, tools/ci/e2e-durations.json). Run a UTC-day third of its
cases by default (every case within 3 days) and every case with TTE_E2E_STATUS_RING_FULL=1 (or any SHOT_DIR run). Helper: tests/e2e/support/day-subset.ts;
pin: tests/repo/status-ring-rotation.test.ts. Do not edit E2E_FULL_FLAGS or tools/ci/nightly-e2e.ts (another agent owns them).

## Outcome

Default run: a UTC-day third of the 7 cases (state, tiles-left/right/tide/tide-motion, plates-lazy, water-slow; slot = utcDay % 3, every case within 3 days). Flag: `TTE_E2E_STATUS_RING_FULL=1` (also any SHOT_DIR run) runs all. The weekly rest run must add `TTE_E2E_STATUS_RING_FULL` to E2E_FULL_FLAGS (not done here, another agent owns that list). Measured on the PC: today's subset (2 tests) 65 s (PC e2e 20261223-071509-short-71fe92) against 458 s before; e2e-durations.json sec set to 150 (458 / 3 estimate; srcTests now 0 because the static counter does not see `if (...) test(`).
Pin: tests/repo/status-ring-rotation.test.ts (2 of 4 cases fail on the old spec).
