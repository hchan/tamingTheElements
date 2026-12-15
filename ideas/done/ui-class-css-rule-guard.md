---
status: done
priority: medium
added: 2026-12-15
---

# UI class CSS rule guard

Generalise tests/repo/hero-lesson-css.test.ts (caught a missing .heroLessonCounter rule): every plain string class passed to `el('tag', 'class')` in src/ui/screens must appear as `.class` in a CSS file under src/ui/styles, bar a short named allowlist. Test: tests/repo/ui-class-css-rule.test.ts.
