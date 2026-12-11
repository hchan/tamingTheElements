---
status: done
sim: no
size: XS
added: 2026-12-08
---

# Pad deadzone slider help is not linked

`deadzoneBox` in src/ui/screens/pad-bindings-section.ts: the help paragraph has no id and the slider has no aria-describedby.
Give the paragraph id `padDeadzone-hint` and link the slider (as settings.ts and settings-speed.ts do). DOM test asserts the link.
