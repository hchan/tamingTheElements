---
status: done
added: 2026-12-13
priority: low
---

# Tutorial: keep the patch flag across lessons in one scene

`next()` in `src/game/app/tutorial-steps.ts` cleared `onPatch` on every lesson change, so a hero already standing on a fire patch at the end of the guard lesson had to step off and on. `next()` now keeps `onPatch` while the next lesson uses the same scene (the fight is not restarted) and clears it when the scene changes. Test in `tutorial-steps.test.ts`.
