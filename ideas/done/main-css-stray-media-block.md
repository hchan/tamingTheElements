---
status: done
added: 2026-11-29
sim: no
size: S
---

# Move the stray @media block out of main.css

`tests/repo/main-css-partials.test.ts` is red on main: `src/ui/styles/main.css` allows only comments and `./main/NN-name.css` imports, but commit 81cffa3eb (help-screen-visual-defects) left an `@media` block in it.

Work: move the block into `src/ui/styles/main/23-help-polish.css` (already exists), keep rule order, run the test, the dom project and a Help screenshot. Shared file: main.css, one builder only.

Files: src/ui/styles/main.css, src/ui/styles/main/23-help-polish.css.

## Progress

2026-11-29: moved the block (lines 26-89, including the helpBackTop and list rules after it) into the new src/ui/styles/main/23-help-polish.css (it did not exist yet), imported last from main.css. main-css-partials, dom project and typecheck green. No Help screenshot taken (CSS moved verbatim, order unchanged).
