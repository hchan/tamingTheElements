---
date: 2026-12-30
report: "In Firefox, choosing Space as a new key could open the capture again or move Space from its old action without being asked"
cause: "The capture moved the focus on Space's keydown and let the keyup click the newly focused button ([idea](../../ideas/done/space-as-new-key-keyup-click-1230.md))"
test: "src/ui/screens/key-bindings-space-capture.dom.test.ts"
screenshot: "none"
---

One defect found by a bug hunt; the table in docs/QA-REGRESSIONS.md is generated from these files.
