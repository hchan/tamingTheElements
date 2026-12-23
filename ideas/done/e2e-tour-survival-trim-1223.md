---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---
# Trim tour-challenges-survival e2e

Goal: `tests/e2e/tour-challenges-survival.spec.ts` costs about 108 s of test time in the newest nightly. Make it cheaper without losing assertions (cut fixed waits, share state, or close as NO-GO with a measured reason).

Acceptance: measured before and after seconds on the PC; every assertion kept; eslint, typecheck and repo guards green.

## Outcome

NO-GO, spec unchanged. Measured on the PC (short lane, job raw-20261223-170551-short-5d5bdd): one test, 20.7 s (36 s whole run), matching `tools/ci/e2e-durations.json` (`sec: 22`). The nightly's 108 s is not the spec's cost: in `nightly-results.json` attempt 1 failed after 50 s with "timed out after 30000 ms waiting for a new ready arena" (the `fight()` wait under load), and the retry passed in 58 s. The test has no fixed waits; all time is arena boot plus two stepped fights, which are the assertions. The real problem is a load-sensitive flake, not cost.
