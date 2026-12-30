---
date: 2026-12-30
report: "Without checkVisibility (Safari before 17.4) the gamepad could stick on a section inside a closed section"
cause: "Only the nearest closed section was checked ([idea](../../ideas/done/pad-stuck-nested-closed-sections-1230.md))"
test: "src/ui/tab-wrap-old-browser.dom.test.ts"
screenshot: "none"
---

Found by an agent's gamepad bug hunt; the table in docs/QA-REGRESSIONS.md is generated from these files.
