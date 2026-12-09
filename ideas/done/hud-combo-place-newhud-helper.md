---
status: done
sim: no
size: S
added: 2026-12-08
---

# hud-combo-place test: newHud helper

`src/game/hud/hud-combo-place.test.ts` repeats `fakeScene()` then `new HudCombo(scene, flags, deps())` 13 times. Add a local `newHud` helper returning `{ hud, scene, made }`. The constructor only reads `deps.viewFrame`, so constructing before the stubs is safe.
