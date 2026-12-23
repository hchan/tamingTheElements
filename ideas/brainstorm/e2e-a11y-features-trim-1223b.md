---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---
# Trim tests/e2e/a11y-features.spec.ts (full e2e under 30 min)

goal: cut `tests/e2e/a11y-features.spec.ts` by at least 25% of its wall-share seconds without dropping an assertion or a title cited by known-red.json or QA-REGRESSIONS.md. Measured: 38 s over 10 tests in nightly raw-20261223-141947-full-68fff0 (sha 1692962); no trim since the announcer-history hook of 2026-12-21; fold tests that boot the same screen, or rotate axe audits per UTC day. Never edit tests/e2e/support.
files: tests/e2e/a11y-features.spec.ts
test: the spec itself, two PC runs before and two after (`corepack pnpm e2e -- a11y-features.spec.ts`)
acceptance: before and after seconds recorded in the Outcome; run `corepack pnpm e2e:durations -- --sync-src --write --only a11y-features.spec.ts` if the test count changes; if nothing is cuttable, close with the measurements.
