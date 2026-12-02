---
status: done
added: 2026-12-01
sim: no
---

# Pin nightsWithoutPass with a unit test

## Problem

`nightsWithoutPass` (tools/ci/slo-logic.ts) counts the 07:00-local slot boundaries crossed since the last passing nightly. It has no test of its own (`grep -rnw nightsWithoutPass tests` is empty). A wrong boundary hour or a sign error in the local offset gives a wrong missed count, and that count drives the nightly SLO level.

Relation to `ideas/done/slo-nightly-counts-nights-without-green.md`: that idea introduced the count (nights without a passing nightly, replacing the not-run-only streak). This idea pins the pure helper directly at the boundary cases; it changes no behaviour.

## Proposed fix

Add tests/repo/slo-nights-without-pass.test.ts with fixed epoch numbers (Date.UTC, never Date.now).

## Test

Same slot gives 0; pass 06:59 and now 07:01 gives 1; three days apart gives 3; a future pass clamps to 0; offset +600 shifts the boundary. Mutation check: `7 * HOUR_MS` to `6 * HOUR_MS` makes the boundary case fail.
