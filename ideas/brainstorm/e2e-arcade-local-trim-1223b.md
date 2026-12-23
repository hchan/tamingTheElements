---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---
# Trim tests/e2e/arcade-local.spec.ts (full e2e under 30 min)

goal: cut `tests/e2e/arcade-local.spec.ts` by at least 25% of its wall-share seconds without dropping an assertion or a title cited by known-red.json or QA-REGRESSIONS.md. Measured: 77 s over 8 tests in nightly raw-20261223-141947-full-68fff0 (sha 1692962); the largest important-tier spec after online-result; last trim 2026-12-21 (72 s to 58 s), so look at sharing arenas or rotating cases per UTC day. Never edit tests/e2e/support.
files: tests/e2e/arcade-local.spec.ts
test: the spec itself, two PC runs before and two after (`corepack pnpm e2e -- arcade-local.spec.ts`)
acceptance: before and after seconds recorded in the Outcome; run `corepack pnpm e2e:durations -- --sync-src --write --only arcade-local.spec.ts` if the test count changes; if nothing is cuttable, close with the measurements.
