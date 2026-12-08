---
status: done
added: 2026-11-30
sim: no
size: S
---
# status-ring-pixel-thresholds-calibrate

Problem: tests/e2e/status-ring-water-slow.spec.ts tick-pixel thresholds (>40 at 1x, >80 at 2x) were never run green.
Evidence: builder report 2026-11-30; no green PC run yet.
Proposed change: calibrate the thresholds from the first green PC run, with margin, via the e2e router.
