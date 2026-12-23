---
status: in-progress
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
