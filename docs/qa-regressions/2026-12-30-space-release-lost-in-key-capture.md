---
date: 2026-12-30
report: "Key bindings: after switching windows with Space held during key capture, the next Space press on a button did nothing"
cause: "The wait for Space's release outlived a release that went to the other window ([idea](../../ideas/done/space-release-lost-in-key-capture-1230.md))"
test: "src/ui/screens/key-bindings-space-capture.dom.test.ts"
screenshot: "none"
---

One defect found in review; the table in docs/QA-REGRESSIONS.md is generated from these files.
