---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Trim tests/e2e/tour-challenges-ladder.spec.ts

Goal: the spec costs about 92 s in the newest nightly. Make it cheaper without losing assertions (cut fixed waits, share state, or go NO-GO with a measured reason). Full e2e must stay under 30 min.

Acceptance: measured before and after seconds from the PC router; every assertion kept; eslint, typecheck and the repo guards green.
