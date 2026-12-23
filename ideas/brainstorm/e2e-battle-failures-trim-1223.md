---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Trim tests/e2e/battle-failures.spec.ts

The newest nightly shows about 71 s of test time for `tests/e2e/battle-failures.spec.ts`. Nightly figures run high under load, so measure alone on the PC first. If it takes under about 25 s alone, close as NO-GO with that number. Otherwise make it cheaper without losing assertions (share boot, cut fixed waits, or rotate secondary cases per day with `pickDaySubset` and a `TTE_E2E_BATTLE_FAILURES_FULL` flag).

## Acceptance

- Measured before and after seconds recorded in the Outcome.
- No assertion lost; `tools/ci/e2e-durations.json` `sec` updated if it differs a lot.
