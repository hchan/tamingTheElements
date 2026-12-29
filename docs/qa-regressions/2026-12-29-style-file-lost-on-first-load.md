---
date: 2026-12-29
report: "If the game's style file did not load on the first visit, the game showed as plain unstyled text and buttons and said nothing"
cause: "The inline script of index.html answered only failed scripts; now the style file is asked for once more, then the page says part of the game did not load, with Reload page (idea [slow-or-failed-loading-1229](../../ideas/done/slow-or-failed-loading-1229.md))"
test: "`src/game/boot/entry-failure.dom.test.ts`"
screenshot: "`.scratch/shots/after/css-missing.png` and `css-dropped-once.png` in the fix worktree"
---

Found by reading the loading path (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
