---
status: done
priority: medium
sim: no
size: S
added: 2026-12-08
---

# void-stage-motion reuses pose-anim tri

void-stage-motion.ts had its own copy of the triangle wave from pose-anim.ts (which has a non-finite guard). Re-export `tri` from pose-anim so the void stage gets the guard.

Acceptance: `git grep -n "function tri" src/game/views` gives one hit; test pins tri(NaN) === 0.
