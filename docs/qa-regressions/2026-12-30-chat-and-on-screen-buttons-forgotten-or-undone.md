---
date: 2026-12-30
report: "With storage full or blocked the Online chat choice was forgotten on the next Online screen, and Settings Save undid a second tab's On-screen buttons"
cause: "Chat preferences skipped the page-memory fallback, and Save wrote the whole touch layout form, changed or not ([idea](../../ideas/done/refused-storage-chat-touch-second-tab-1230.md))"
test: "src/game/app/online-chat-refused-storage-1230.dom.test.ts, src/ui/screens/settings-touch-keep-1230.dom.test.ts"
screenshot: "none"
---

Found by a bug hunt; the table in docs/QA-REGRESSIONS.md is generated from these files.
