---
status: in-progress
added: 2026-12-23
size: S
sim: no
class: chore
priority: high
---

# Trim tests/e2e/trap-art.spec.ts by UTC-day rotation

trap-art.spec.ts costs about 175 s for 8 tests (tools/ci/e2e-durations.json), each with its own Arcade boot. Keep the World Tour decal test and the Ember Moth test daily; rotate the three hero cases and the two wall cases by UTC day (tests/e2e/support/day-subset.ts); `TTE_E2E_TRAP_ART_FULL=1` or a SHOT_DIR run runs all.

Acceptance: daily cost about 4 tests instead of 8, every case runs at least once every 3 days, green on the PC.
