---
date: 2026-12-30
report: "After Update needed, the Online screen's Reload button brought the page back with the usual three heroes instead of the chosen ones"
cause: "That button reloaded without the event that carries the picks over (idea [online-reload-keeps-picks-1230](../../ideas/done/online-reload-keeps-picks-1230.md))"
test: "`src/game/app/online-quick-keeps-picks.dom.test.ts`"
screenshot: "none"
---

Found by a stored-data bug hunt (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
