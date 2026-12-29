---
date: 2026-12-29
report: "In WebKit (Safari's engine) Help opened with the closed section headings painted over the How to fight text (found by the Firefox and WebKit menu walk)"
cause: "WebKit lays out a `column-span: all` panel inside CSS columns wrongly on first paint; the lessons now sit above the columns (idea [firefox-safari-menus-1229](../../ideas/done/firefox-safari-menus-1229.md))"
test: "`src/ui/screens/safari-menus.dom.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
