---
status: in-progress
added: 2026-12-23
priority: high
class: chore
---

# Rotate headless-fixed-tick-shots cases by UTC day (e2e-headless-fixed-tick-rotate-1223)

Cut tests/e2e/headless-fixed-tick-shots.spec.ts wall time by at least 40%: non-pinned shot cases rotate by UTC day (each runs at least once every 3 days);
TTE_E2E_HEADLESS_TICK_FULL=1 or a SHOT_DIR run executes all. Picker in tests/e2e/support/headless-tick-pick.ts, pinned by a tests/repo test.
