---
status: done
added: 2026-12-23
priority: high
class: chore
---

# Rotate headless-fixed-tick-shots cases by UTC day (e2e-headless-fixed-tick-rotate-1223)

Cut tests/e2e/headless-fixed-tick-shots.spec.ts wall time by at least 40%: non-pinned shot cases rotate by UTC day (each runs at least once every 3 days);
TTE_E2E_HEADLESS_TICK_FULL=1 or a SHOT_DIR run executes all. Picker in tests/e2e/support/headless-tick-pick.ts, pinned by a tests/repo test.

## Outcome

tests/e2e/headless-fixed-tick-shots.spec.ts now runs one slot of its five cases per UTC day (`utcDay % 3`, picker tests/e2e/support/headless-tick-pick.ts,
pinned by tests/repo/headless-tick-pick.test.ts); TTE_E2E_HEADLESS_TICK_FULL=1 or SHOT_DIR runs all. No case is pinned (none cited in QA-REGRESSIONS or known-red).
Measured on the PC, 1 worker: before 5 passed in 149 s (job raw-20261223-074914-short-49f8f1, sha 342e53d; the 368 s in e2e-durations.json was stale, 13 tests).
After, today's slot 2 (mirror foe only): 1 passed in 22 s (job raw-20261223-080209-short-1e1045, sha ddb441e = HEAD 965e16c), a cut of 85%.
Slots 0 and 1 run two cases each (estimate about 60 s, a cut of about 60%). Long gate: visual, no @smoke.
