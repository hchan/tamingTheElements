---
date: 2026-12-29
report: "In Firefox, Tab on Settings stopped on an unnamed box before the first section (found by the Firefox and WebKit menu walk)"
cause: "Firefox makes a scrolling box a Tab stop, and the settings form had no name (idea [help-jump-focus-ring-1229](../../ideas/done/help-jump-focus-ring-1229.md))"
test: "`src/ui/screens/settings-sections.dom.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
