---
date: 2026-12-29
report: "A key held down while a new screen appeared could press that screen's button by auto-repeat"
cause: "The button refused presses only for half a second, and a long system repeat delay outlasts that (idea [untested-press-and-garrison-files-1229](../../ideas/done/untested-press-and-garrison-files-1229.md))"
test: "`src/game/app/settle-presses.dom.test.ts`"
screenshot: "none"
---

Found by testing a suspected fault; the table in docs/QA-REGRESSIONS.md is generated from these files.
