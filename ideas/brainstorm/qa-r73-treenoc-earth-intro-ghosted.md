---
status: in-progress
added: 2026-11-27
---

# Earth round intro: Treenoc still ghosted (QA r73 #5)

QA r73 saw Treenoc pale with a halo in the Earth round intro (f-rokcore-treenoc-intro.png). QA r74 scorecard: "less pale but still ghosted". The code does not fix it: `src/game/fx/hero-grade.ts` leaves alpha untouched, so the cause is the sheet art itself.

Next: check the Earth intro frame with a real-game screenshot, then decide whether the Treenoc sheet needs a re-bake (art, art-director approval) or a grade-only tweak. Not a code-only fix.
