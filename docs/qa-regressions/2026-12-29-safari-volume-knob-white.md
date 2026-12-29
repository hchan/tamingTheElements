---
date: 2026-12-29
report: "In WebKit (Safari's engine) the volume sliders had a white system knob instead of the yellow one (found by the Firefox and WebKit menu walk)"
cause: "The slider styled the knob but kept the native look on the input itself (idea [firefox-safari-menus-1229](../../ideas/done/firefox-safari-menus-1229.md))"
test: "`src/ui/screens/safari-menus.dom.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
