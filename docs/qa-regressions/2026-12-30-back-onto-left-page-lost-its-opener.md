---
date: 2026-12-30
report: "After Quit to menu in a hero practice, browser Back then leaving the practice went to the main menu, not the hero picker"
cause: "The router replaced the opener kept on the history entry with the screen just left (idea [back-onto-left-page-keeps-its-opener-1230](../../ideas/done/back-onto-left-page-keeps-its-opener-1230.md))"
test: "`src/ui/return-after-reload.dom.test.ts`"
screenshot: "none"
---

Found by a Back button hunt (not owner-reported).
