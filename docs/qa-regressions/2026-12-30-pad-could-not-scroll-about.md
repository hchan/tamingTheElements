---
date: 2026-12-30
report: "With a gamepad the credits on About could not be scrolled into view, and on Objectives a save from another tab moved focus from Begin next chapter to Back"
cause: "Up and down scrolled only the window, not a box scrolling inside it; the button had no id to find it again after the redraw (idea [pad-reads-scrolling-boxes-1230](../../ideas/done/pad-reads-scrolling-boxes-1230.md))"
test: "`src/ui/pad-scroll.dom.test.ts`, `src/ui/screens/follow-save.dom.test.ts`"
screenshot: "none"
---

Found by reading the code (not owner-reported).
