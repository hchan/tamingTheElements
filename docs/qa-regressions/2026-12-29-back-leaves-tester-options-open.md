---
date: 2026-12-29
report: "Pressing the browser's Back button with Tester options open left the panel over the page it arrived at"
cause: "The panel is a modal on the page body and nothing closed it when the address changed (idea [back-closes-tester-panel-1229](../../ideas/done/back-closes-tester-panel-1229.md))"
test: "`src/ui/tester/panel-route.dom.test.ts`"
screenshot: "none"
---

Found by hunting Back, Forward and reload (not owner-reported).
