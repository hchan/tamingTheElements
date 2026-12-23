---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Trim tests/e2e/ko-fx-shot.spec.ts from 6 tests (7 boots) to 4 tests (5 boots)

Goal: merge the wash-peak and red/blue split KO tests into one (seek 40 check split, 200 check wash, 400 check split 0; shockSeek is absolute); merge the two reduced-motion KO tests into one (ko with ARM_PEAK, peak below 1.001, shockFx wash/split/rings none); take canvas screenshots only when SHOT_DIR is set.

Acceptance: about 18 s of the recorded 56 s saved (estimate). Every assertion is kept: punch-in above 1.05, the reduced-motion zoom, wash, split and rings.
