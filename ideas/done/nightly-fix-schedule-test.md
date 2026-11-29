---
status: done
added: 2026-11-29
---

# Direct test for tools/ci/nightly-fix-logic-schedule.ts

sim: no | size: small | blocked-by: none

No test imports tools/ci/nightly-fix-logic-schedule.ts directly. Add tests/repo/nightly-fix-logic-schedule.test.ts covering: deadlineFor, deadlineReached, canStartRound, capTimeout, retryAllowed, spendAllowed, failureSpendAllowed edges. Pure functions; no source edit unless a bug is found (report it). Prove a test fails when one branch is mutated, then revert. Do not touch tools/ci/*.json.
