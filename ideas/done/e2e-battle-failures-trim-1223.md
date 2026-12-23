---
status: done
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

## Outcome

NO-GO. Measured alone on the PC (job raw-20261223-171953-short-9ed876, 4 tests): 2.9 + 1.9 + 2.1 + 5.4 = 12.3 s of test time, 18 s wall including boot. That is under the 25 s threshold, so no change was made (before 12.3 s, after 12.3 s). The nightly's 71 s was load inflation. `tools/ci/e2e-durations.json` says 9 s, within about 3 s of the measurement, left as is.
