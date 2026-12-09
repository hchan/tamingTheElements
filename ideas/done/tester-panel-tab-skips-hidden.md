---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Tester panel Tab skips hidden controls

trapTab's FOCUSABLE list also matches checkboxes inside the hidden #testerArcadeOptions box, so Tab from the last Options control targets a hidden input and focus never moves. Filter out items with a `[hidden]` ancestor. Files: src/ui/tester/panel.ts, src/ui/tester/panel.dom.test.ts.
