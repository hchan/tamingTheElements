---
date: 2026-12-30
report: "In Firefox a Space held or mashed from the fight could press a new screen's button on release"
cause: "settlePresses cancelled only the keydown, and Firefox clicks on Space's keyup (idea [firefox-space-keyup-settle-1230](../../ideas/done/firefox-space-keyup-settle-1230.md))"
test: "`src/game/app/settle-presses.dom.test.ts`"
screenshot: "none"
---

Found by testing a suspected fault, modelled in a dom test and not watched in Firefox; the table in docs/QA-REGRESSIONS.md is generated from these files.
