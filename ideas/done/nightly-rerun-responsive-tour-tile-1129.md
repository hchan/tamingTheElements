---
status: done
added: 2026-12-01
source: nightly-four-nights-no-pass
---

# Rerun responsive and tour-tile specs red on the 11-29 night

Goal: rerun specs that were red on the 11-29 night and not confirmed green on main since: tests/e2e/responsive.spec.ts (fit assert at 1280x720) and tests/e2e/tour-tile-name-size.spec.ts (screenshot step). Fix the cause if red.

## Result (2026-12-01)

Round 1 on main (PC, sha 7626a6f): tour-tile-name-size green; responsive.spec.ts:87 red at 2560x1440 and 3440x1440 (expected bw 1920, got 2560): the spec predated `pickResolution` (support-1440p-display, 1x 1440p renders at 2x). The 1280x720 fit assert and the screenshot step were not the cause. Fix: spec uses `pickResolution(dsf, w, h)`. Round 2 (PC, sha 1d3ae61): 20 passed, 0 failed.
