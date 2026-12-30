---
date: 2026-12-29
report: "After reloading Key Bindings or About, Back went to the main menu instead of Help or Settings"
cause: "The page it was opened from was held only in memory, which a reload empties (idea [back-after-reload-1229](../../ideas/done/back-after-reload-1229.md))"
test: "`src/ui/return-after-reload.dom.test.ts`"
screenshot: "none"
---

Found by a fault hunt (not owner-reported).
