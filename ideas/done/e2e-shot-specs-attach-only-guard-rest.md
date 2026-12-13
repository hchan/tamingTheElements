---
status: done
added: 2026-12-13
priority: low
---

# Guard the remaining attach-only shot specs

`git grep -L expect tests/e2e/*.spec.ts` still lists hero-facing-action-shots, hero-facing-end-shots and hero-facing-move-shots. Add the same live-fight assertion (both teams in `__TTE__.arena.characters()`) before their screenshots, as done in hero-facing-shots.spec.ts.
