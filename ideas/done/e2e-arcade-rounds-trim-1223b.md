---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---
# Trim tests/e2e/arcade-rounds.spec.ts (full e2e under 30 min)

goal: cut `tests/e2e/arcade-rounds.spec.ts` by at least 25% of its wall-share seconds without dropping an assertion or a title cited by known-red.json or QA-REGRESSIONS.md. Measured: 40 s over 3 tests in nightly raw-20261223-141947-full-68fff0 (sha 1692962); trimmed 2026-12-21 (5 to 3 tests), so only rotation or cheaper stepping is left. Never edit tests/e2e/support.
files: tests/e2e/arcade-rounds.spec.ts
test: the spec itself, two PC runs before and two after (`corepack pnpm e2e -- arcade-rounds.spec.ts`)
acceptance: before and after seconds recorded in the Outcome; run `corepack pnpm e2e:durations -- --sync-src --write --only arcade-rounds.spec.ts` if the test count changes; if nothing is cuttable, close with the measurements.

## Outcome

Folded the reduced-motion check into the Versus tests (scale>1 in the round-flow test, reduced motion via emulateMedia in the sudden-death test), leaving one Classic demo load. Spec wall time on the PC, one run each: 33 s before (job raw-20261223-165109-short-7128a2), 26 s after (job raw-20261223-165621-short-cf92bd); 22 s in an earlier run before 2 assertions were added to hold the expect floor. No assertion dropped, 3 tests kept.
