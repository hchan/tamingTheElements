---
status: done
added: 2026-11-29
sim: no
size: S
---

# Split 07-hero-grid.css

`src/ui/styles/main/07-hero-grid.css` is 501 lines. Move the hero detail panel rules unchanged into `08-hero-panel.css` (partials 08-12 renumbered to 09-13 because main.css imports must be NN-name with strictly increasing NN), imported right after 07 in `main.css`; point `tests/repo/hero-lesson-css.test.ts` at the new file.

Done: shipped, merge c03528922 (hero-grid-css-split).
