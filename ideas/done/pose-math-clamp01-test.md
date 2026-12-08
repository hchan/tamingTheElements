---
status: done
added: 2026-12-01
---

# Direct test for clamp01 in pose-math

## Problem
`clamp01` (src/game/views/pose-math.ts) is used by easeOutCubic, easeOutBack, cc-pose and pose-depth but has no direct test; a swapped bound would only show up indirectly.

## Proposed fix
Add a colocated test in src/game/views/pose-math.test.ts covering the clamp boundaries.

## Test
-0.1 gives 0, 0 gives 0, 0.5 gives 0.5, 1 gives 1, 1.1 gives 1. Mutation: swapping the bounds makes it fail.
