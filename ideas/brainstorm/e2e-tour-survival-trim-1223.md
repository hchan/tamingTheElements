---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---
# Trim tour-challenges-survival e2e

Goal: `tests/e2e/tour-challenges-survival.spec.ts` costs about 108 s of test time in the newest nightly. Make it cheaper without losing assertions (cut fixed waits, share state, or close as NO-GO with a measured reason).

Acceptance: measured before and after seconds on the PC; every assertion kept; eslint, typecheck and repo guards green.
