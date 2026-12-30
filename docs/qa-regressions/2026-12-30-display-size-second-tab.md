---
date: 2026-12-30
report: "Display Size, Reduce motion and High contrast saved in a second tab did not show on the open page until a reload (bug hunt)."
cause: "Nothing in src/game/app/main.ts listened for another tab writing the save."
test: "[main-other-tab-look](../../src/game/app/main-other-tab-look.dom.test.ts)"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
