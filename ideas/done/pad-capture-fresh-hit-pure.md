---
status: done
sim: no
size: S
added: 2026-12-08
---

# Pad capture: pure fresh-hit detection

Extract the "fresh button press vs held since capture began" logic of the gamepad capture poll in
`src/ui/screens/pad-bindings-section.ts` into a pure exported `freshPadHit(ignore, held)` and unit-test it in node.
