---
date: 2026-12-30
report: "Pressing Export save or Download replay again while the file was still being prepared downloaded it more than once"
cause: "Each press started its own read or code load, and each one ended in a download ([idea](../../ideas/done/export-save-repeat-press.md))"
test: "src/ui/screens/settings-export.dom.test.ts, src/game/app/download-repeat.test.ts"
screenshot: "none"
---

One defect found by a bug hunt; the table in docs/QA-REGRESSIONS.md is generated from these files.
