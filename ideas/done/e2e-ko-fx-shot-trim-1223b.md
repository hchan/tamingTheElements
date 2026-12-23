---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Trim tests/e2e/ko-fx-shot.spec.ts from 6 tests (7 boots) to 4 tests (5 boots)

Goal: merge the wash-peak and red/blue split KO tests into one (seek 40 check split, 200 check wash, 400 check split 0; shockSeek is absolute); merge the two reduced-motion KO tests into one (ko with ARM_PEAK, peak below 1.001, shockFx wash/split/rings none); take canvas screenshots only when SHOT_DIR is set.

Acceptance: about 18 s of the recorded 56 s saved (estimate). Every assertion is kept: punch-in above 1.05, the reduced-motion zoom, wash, split and rings.

## Outcome

ko-fx-shot.spec.ts went from 6 tests (7 boots, 2m30s run, sum of tests 145.6 s) to 4 tests (5 boots, 56 s run, sum 51.8 s) on the PC short lane (measured, 2 runs; the second reused the first's server result). shockSeek is absolute (it sets the ages), so one KO walks split 40, wash 200, split 0 at 400. The two reduced-motion KO tests are one test. Canvas screenshots are taken only when SHOT_DIR is set. All assertions kept. tools/ci/e2e-durations.json srcTests synced 6 -> 4 (builder-result-file test pins it).
