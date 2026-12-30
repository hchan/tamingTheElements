---
date: 2026-12-29
report: "With browser storage blocked, the first-fight card came back in every fight, even after Got it"
cause: "The card's seen flag went only to localStorage, with no page-memory fallback like other device flags (idea [first-run-hint-blocked-storage-1229](../../ideas/done/first-run-hint-blocked-storage-1229.md))"
test: "`src/game/app/first-run-hint-blocked.dom.test.ts`"
screenshot: "none"
---

Found by hunting the first-run path (not owner-reported).
