---
status: done
added: 2026-11-29
---

# Nightly status: "9 failures counted but 2 listed" for old status files

Goal: `pnpm nightly:status` for c4cabb0 prints `WARNING: 9 failures counted but 2 listed; the list is incomplete`. Diagnosis: `nightly-results.json` really holds 9 unexpected tests (responsive.spec.ts "menu, help, garrison and battle fit the viewport" x8 and weather-d5-help.spec.ts x1), so the list is complete once repeats are collapsed. The stored `nightly-status.json` was written before commit 8c3012f1f, which keeps collapsed repeats as `times` (`dedupeByTitle` in tools/ci/nightly-status.ts); its two entries carry no `times`, so `describeStatus` sums 2 against `counts.failed` 9. Change: when `nightly-results.json` for the same sha is present, `describeStatus` (or `readStatus`) rebuilds `failed` and `times` from it instead of warning; when it is absent and entries lack `times`, print `counts include collapsed repeats from an older status; run nightly:collect` instead of calling the list incomplete. Also let the Playwright json reporter path add `times` for any failed spec shape it cannot read (a failure outside `spec.tests`, for example a `beforeAll` error), counting it as `<unlisted>` so the sums match.
Files: tools/ci/nightly-status.ts, tools/ci/nightly-e2e.ts (readStatus), its existing test file under tools/ci or tests/repo.
Tests: a vitest with a status whose `failed` lacks `times` and counts.failed 9 plus a results json with 8 + 1 failures: fails without the change (warning printed), passes with it (no warning, all 9 attributed).
Acceptance: the status for an old file shows no false "incomplete" warning, and a real gap still warns. Sim: no.
