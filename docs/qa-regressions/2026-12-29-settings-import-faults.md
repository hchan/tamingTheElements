---
date: 2026-12-29
report: "Save on an older Settings screen undid another tab's import; a damaged file flooded the error line; a late file asked to overwrite over another screen"
cause: "Settings wrote every form value, the validator's messages were not cut, and the import did not check the screen was still open (idea [import-faults-1229](../../ideas/done/import-faults-1229.md))"
test: "`src/ui/screens/settings-import-faults.dom.test.ts`"
screenshot: "none"
---

Found by testing (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
