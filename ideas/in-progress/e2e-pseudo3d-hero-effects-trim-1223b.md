---
status: in-progress
added: 2026-12-23
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/pseudo3d-hero-effects.spec.ts wall time

Owner priority: full e2e at 30 min or less. e2e-durations.json says 177 s for 4 tests; an earlier measurement (7e0cbf7d6, 508ffb7d9) found about 74 s now and a merge-and-stride trim saved only 4%. Measure again on the PC; cut what is safe (shared arena, fewer frames, per-day rotation) without losing assertions, else close NO-GO with the measured reason.
