---
status: done
added: 2026-12-01
---

# Unit test awakeMs in tools/ci/detect-logic.ts

## Problem
`awakeMs` (tools/ci/detect-logic.ts) sums how much of a time range overlaps the owner's awake spans. It decides the gate-no-verdict and awake-age checks, yet no test covers it directly, so an inverted Math.max/Math.min would go unnoticed.

## Proposed fix
Add tests/repo/detect-logic-awake-ms.test.ts pinning the overlap arithmetic. No behaviour change; the function is already exported.

## Test
Cases: empty spans give 0; a span fully inside the range; partial overlap on either side; touching spans give 0; two spans are summed. Mutation check: swap Math.max/Math.min and confirm the test fails.
