---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---
# Trim tests/e2e/tour.spec.ts (full e2e under 30 min)

goal: cut `tests/e2e/tour.spec.ts` by at least 25% of its wall-share seconds without dropping an assertion or a title cited by known-red.json or QA-REGRESSIONS.md. Measured: 35 s over 5 tests in nightly raw-20261223-141947-full-68fff0 (sha 1692962); no trim merge on main since 2026-12-20; share one boot between the tour map tests. Never edit tests/e2e/support.
files: tests/e2e/tour.spec.ts
test: the spec itself, two PC runs before and two after (`corepack pnpm e2e -- tour.spec.ts`)
acceptance: before and after seconds recorded in the Outcome; run `corepack pnpm e2e:durations -- --sync-src --write --only tour.spec.ts` if the test count changes; if nothing is cuttable, close with the measurements.
