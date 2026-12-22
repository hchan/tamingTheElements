---
status: done
priority: high
class: bug
added: 2026-12-20
---

# arcade-pan far-apart and tutorial practice reds at 4 workers (e2e-30min-t7c-pan-tutorial-reds-1220)

Both failed in the 4-worker important-tier PC run (sha 33f3d4b) and pass on an idle PC at 1 worker (13 of 13 before the change). No recent UI merge
(4c2cc1347 settings viewport) touches either screen.

- `tests/e2e/arcade-pan.spec.ts` "far-apart fighters zoom out to the floor": TEST BUG, load-exposed. The camera clamps its centre with its current zoom, but the
  poll compared centerX (tolerance 1 px) against the clamp at the target zoom. A zoom still 0.0012 short (inside the 0.004 tolerance) puts the clamped centre
  1.8 px off (961.77 vs 960), and the poll timed out. The helper now clamps with the seen camZoom.
- `tests/e2e/tutorial.spec.ts` "walks the lessons and finishes": LOAD FLAKE (60 s test timeout, four arena builds under SwiftShader at 4 workers). Split into
  lessons 1-8 and the patch lessons 9-11 (shared `toLesson8` helper); no timeout raised. Long gate, unchanged tier.

## Outcome

Specs: tests/e2e/arcade-pan.spec.ts, tests/e2e/tutorial.spec.ts. No src change.
