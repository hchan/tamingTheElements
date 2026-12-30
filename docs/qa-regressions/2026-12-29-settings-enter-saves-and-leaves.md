---
date: 2026-12-29
report: "Pressing Enter on a Settings checkbox, game speed or volume slider saved the form and left for the main menu"
cause: "The controls sit in a form with a Save button, so the browser submitted it on Enter (idea [settings-enter-saves-and-leaves-1229](../../ideas/done/settings-enter-saves-and-leaves-1229.md))"
test: "`src/ui/screens/settings-enter-key.dom.test.ts`"
screenshot: "none"
---

Found by reading the screen's keyboard paths (not owner-reported).
