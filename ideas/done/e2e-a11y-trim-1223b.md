---
status: done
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

## Outcome

NO-GO. Measured before: 21.2 s wall (5 tests, PC job raw-20261223-165540-short-e84f4a, sha 2fca7b6), matching `tools/ci/e2e-durations.json` (`sec: 21`); no update needed. The nightly's 29 s was PC noise: an after-run of a candidate change measured 29.3 s (job raw-20261223-165732-short-9b98ca) although the untouched tests were also 50% slower (story mode 2.8 s to 4.4 s). The candidate (rotate the 9 chapter-3 menu screens over 3 UTC days via pickDaySubset plus TTE_E2E_A11Y_FULL, settings pinned) would save only about 2-3 s (about 10%, under the 25% goal) and costs daily axe-ratchet coverage for 6 screens; a second after-run was served from the first job's cache, so no clean after-number exists. Sharing a page across screens is not safe: tests need distinct saves/routes. The cost is the axe analyze per screen (about 0.3 s x 25), which cannot be cut without dropping assertions. Spec unchanged.
