---
status: in-progress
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
