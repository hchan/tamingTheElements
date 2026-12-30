---
date: 2026-12-30
report: "While the Help screen waited for a new gamepad button, the press that woke or plugged back a gamepad was bound to the action"
cause: "The capture only ignored buttons down when it began (idea [pad-capture-wake-and-swap-1230](../../ideas/done/pad-capture-wake-and-swap-1230.md))"
test: "`src/ui/screens/pad-bindings-wake.dom.test.ts`"
screenshot: "none"
---

Found by probing with fake gamepads (not owner-reported).
