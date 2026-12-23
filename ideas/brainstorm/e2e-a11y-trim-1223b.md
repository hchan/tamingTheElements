---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---
# Trim tests/e2e/a11y.spec.ts (full e2e under 30 min)

goal: cut `tests/e2e/a11y.spec.ts` by at least 25% of its wall-share seconds without dropping an assertion or a title cited by known-red.json or QA-REGRESSIONS.md. Measured: 29 s over 5 tests in nightly raw-20261223-141947-full-68fff0 (sha 1692962); only the announcer-history hook (2026-12-22) touched it; share page loads between its five tests. Never edit tests/e2e/support.
files: tests/e2e/a11y.spec.ts
test: the spec itself, two PC runs before and two after (`corepack pnpm e2e -- a11y.spec.ts`)
acceptance: before and after seconds recorded in the Outcome; run `corepack pnpm e2e:durations -- --sync-src --write --only a11y.spec.ts` if the test count changes; if nothing is cuttable, close with the measurements.
