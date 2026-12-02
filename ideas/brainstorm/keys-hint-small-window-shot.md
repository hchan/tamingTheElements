---
status: idea
added: 2026-12-02
---
# Battle keys hint: prove it covers no control on a small window

## Problem
`#arcadeKeysHint` (src/game/app/arcade-versus.ts keysHint) now has a 14px font and a dark backing panel. A larger hint may wrap and cover the action bars or HUD bars at 960x540 with the Smallest display size.

## Proposed fix
Measure the hint's bounding box against both action bars and the top HUD bars at 960x540 (Smallest) and 1280x720. If it overlaps, shrink max-width or move it up, keeping 14px text.

## Test
Extend tests/e2e/arcade-local.spec.ts: bounding-box non-intersection at both sizes, plus a screenshot of each saved to .scratch.
