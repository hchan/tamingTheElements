---
status: done
added: 2026-12-08
sim: no
size: S
---

# tag-entry uses clamp01; posePivot test

Use `clamp01` from pose-math in `tagEntrySlide`, and add `src/game/views/pose-pivot.test.ts` covering `posePivot` (rotation 0, 90 degrees, non-unit scale).

Result: part 1 dropped. `pose-math.ts` already imports `tag-entry.ts`, so importing `clamp01` there creates a depcruise `no-circular` error. Move `clamp01` to a leaf module first if wanted. The posePivot test was added.
