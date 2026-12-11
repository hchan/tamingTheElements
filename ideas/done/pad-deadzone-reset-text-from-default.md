---
status: done
sim: no
size: S
added: 2026-12-08
---

# Pad deadzone reset text from the default constant

`deadzoneBox` in src/ui/screens/pad-bindings-section.ts types "40 percent" in the reset message while the value is `PAD_DEADZONE_DEFAULT`. Add a local `percentText` helper, use it in `showDz` and the reset message.
