---
status: done
sim: no
size: S
added: 2026-12-08
---

# clamp01 as a leaf module in views

tag-entry.ts hand-writes `Math.min(1, Math.max(0, t))` because pose-math.ts imports tag-entry (no-circular). Move `clamp01` into a leaf `src/game/views/clamp01.ts`, re-export from pose-math, use it in tag-entry, add a tiny test.
