---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Trim tests/e2e/tour-challenges-ladder.spec.ts

Goal: the spec costs about 92 s in the newest nightly. Make it cheaper without losing assertions (cut fixed waits, share state, or go NO-GO with a measured reason). Full e2e must stay under 30 min.

Acceptance: measured before and after seconds from the PC router; every assertion kept; eslint, typecheck and the repo guards green.

## Outcome

NO-GO. Measured on the PC (queue job raw-20261223-170712-short-5cb5e2, short lane): the single test takes 26.0 s (run 41.9 s with startup); the 92 s in the nightly was load inflation. After: unchanged, 26 s. The cost is two required best-of-3 fights (about 600 sim ticks each, stepped in the page); the win and the loss path are separate assertions on the rung climb, so neither fight can be seeded away or dropped without losing coverage, and there are no fixed waits to cut. tools/ci/e2e-durations.json `sec` corrected from 16 to 26.
