---
status: in-progress
priority: high
added: 2026-12-23
size: S
sim: no
class: chore
---
# hero-facing-sweep: rotate heroes by UTC day

tests/e2e/hero-facing-sweep.spec.ts is the slowest e2e spec (1021 s in tools/ci/e2e-durations.json). Run a rotating subset by UTC day (hero index mod 4), all heroes under TTE_E2E_FACING_FULL=1 (added to E2E_FULL_FLAGS). The contact sheet builds from the heroes that ran.
