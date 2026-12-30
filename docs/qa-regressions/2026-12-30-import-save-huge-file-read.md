---
date: 2026-12-30
report: "Import save read a file of any size, so a huge wrong file could freeze the page"
cause: "No size check before the file was read and parsed ([idea](../../ideas/done/import-huge-save-and-blank-room-name-1230.md))"
test: "src/ui/screens/settings-import-size.dom.test.ts"
screenshot: "none"
---

One defect found by testing; the table in docs/QA-REGRESSIONS.md is generated from these files.
