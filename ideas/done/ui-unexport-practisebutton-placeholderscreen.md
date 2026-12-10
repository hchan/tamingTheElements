---
status: done
added: 2026-12-08
sim: no
size: S
---

# Unexport practiseButton and placeholderScreen

hero-lesson.ts `practiseButton` and router.ts `placeholderScreen` are also file-local (follow-up of ui-unexport-file-local-helpers). Re-grep for outside users first, then drop `export`.
