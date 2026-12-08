---
status: done
added: 2026-12-02
---
# Test levelFor thresholds in slo-logic

## Problem
`levelFor` (tools/ci/slo-logic.ts) maps a missed-slot count to ok/warn/breach/escalate for every SLO stage, but no test pins its boundaries. An off-by-one (`>=` turned into `>`) would silently delay a breach or escalation.

## Proposed fix
Add tests/repo/slo-logic-level-for.test.ts calling `levelFor(missed, {warn, breach, escalate})` with thresholds that differ from each other (2, 4, 7), so a swapped field is caught too.

## Test
Each threshold exactly and one below it, plus zero and far above escalate. Mutation: change `>= r.breach` to `> r.breach`; the breach-boundary case must fail.
