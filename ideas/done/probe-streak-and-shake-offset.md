---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
---

# Test probes for the hit streak count and the shake offset

`tests/e2e/headless-fixed-tick-shots.spec.ts` has no probe for either, so it counts gold streak pixels in the screenshot (fragile to palette changes) and derives the shake offset as `camera().scrollX - (centerX - 640 / camZoom)` (a rounded integer, can be 0 or 1 px on a weak frame). Add `__TTE__.arena` probes: live streak count and age from `hit-streak-view.ts`, and the applied shake offset from `camera-shake.ts`; then swap the spec's pixel count and derived offset for them.
