---
date: 2026-12-29
report: "With browser storage full, the first-fight card, the Practice pointer, lesson done marks and volume choices came back on the next screen"
cause: "A refused write was swallowed and the old value read back (idea [first-run-hint-blocked-storage-1229](../../ideas/done/first-run-hint-blocked-storage-1229.md))"
test: "`src/game/app/refused-writes.dom.test.ts`"
screenshot: "none"
---

Found by hunting the first-run path (not owner-reported).
