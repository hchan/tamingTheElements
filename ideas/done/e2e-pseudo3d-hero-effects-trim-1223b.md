---
status: done
added: 2026-12-23
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/pseudo3d-hero-effects.spec.ts wall time

Owner priority: full e2e at 30 min or less. e2e-durations.json says 177 s for 4 tests; an earlier measurement (7e0cbf7d6, 508ffb7d9) found about 74 s now and a merge-and-stride trim saved only 4%. Measure again on the PC; cut what is safe (shared arena, fewer frames, per-day rotation) without losing assertions, else close NO-GO with the measured reason.

## Outcome (NO-GO, spec unchanged)

Measured on the PC, job raw-20261223-164751-short-b8d263, sha add5408: 39.7 + 13.4 + 12.1 + 9.2 = 74.4 s summed test time (86 s job). The 177 s in tools/ci/e2e-durations.json is stale. The earlier attempt (927291442, merge flip test into the super arena, stride the fade wait) saved about 4% (74.3 to 71.4 s), inside noise. Shots are already SHOT_DIR-only. Remaining time is arena boots (8-10 s each) plus per-frame render waits on SwiftShader that need real frames; each test asserts a distinct effect (shade on/off, flip, frost shards, lunge afterimages), so rotating per day would drop assertions for about 20-60 s saved at most. No safe cut found. Follow-up for the coordinator: durations.json could record 74 s instead of 177 s.
