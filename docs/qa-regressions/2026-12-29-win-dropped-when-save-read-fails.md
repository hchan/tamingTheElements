---
date: 2026-12-29
report: "A fight won while the save could not be read at the end showed Match result lost, and the win and any Snagged hero were gone"
cause: "A failed write was kept for Retry saving but a failed read threw the result away (idea [saved-progress-can-be-lost-1229](../../ideas/done/saved-progress-can-be-lost-1229.md))"
test: "`src/game/app/flow-battle.dom.test.ts`"
screenshot: "none"
---

Found by reading the code (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
