---
status: done
added: 2026-12-23
priority: high
class: chore
---

# Rotate the responsive e2e viewports by UTC day (nightly e2e under 30 min)

Goal: run a UTC-day subset of the viewports by default instead of every one every night, all of them under a full flag.
tools/ci/e2e-durations.json lists responsive.spec.ts at 166 s (17 tests), but e2e-30min-trim-responsive-1221 found that stale:
responsive.spec.ts now loops only the two pinned widths (800x600, 1280x720) plus the resize test; the six other widths live in
responsive-wide.spec.ts (55 s, 12 tests). So the rotation applies to the WIDE_VIEWPORTS loop; the pinned two stay every run.
The shared list is not changed; the spec filters locally through a DOM-free picker in tests/e2e/support/.

## Outcome

Rotated the WIDE_VIEWPORTS loop of tests/e2e/responsive-wide.spec.ts (picker: tests/e2e/support/day-subset.ts and responsive-wide-pick.ts, pinned by
tests/repo/day-subset.test.ts). Two of the six wide widths run per UTC day (all six within 3 days); the pinned 800x600 and 1280x720 plus the resize
test in responsive.spec.ts (@smoke unchanged) run every night. Flag for the full set: `TTE_E2E_RESPONSIVE_FULL=1` (or any SHOT_DIR run); it is not yet in
E2E_FULL_FLAGS (left to the coordinator; that file was off limits here).

BEFORE (PC job 20261223-072614-short-4f228d, both specs, 17 passed): responsive.spec.ts 14.1 test-s, responsive-wide.spec.ts 57.8 test-s.
AFTER (PC job 20261223-074853-short-087825, 9 passed on a day showing 2560x1440 dsf2 and 3440x1440 ultrawide): wide 22.8 test-s, responsive.spec.ts 16.2 test-s
(run-to-run noise). Saving about 35 test-seconds per night. The 166 s in e2e-durations.json was stale (see e2e-30min-trim-responsive-1221); not edited.
