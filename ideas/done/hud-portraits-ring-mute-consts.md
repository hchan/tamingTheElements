---
status: done
sim: no
size: S
added: 2026-12-08
---

# HUD portraits ring mute consts

`src/game/hud/hud-portraits.ts` repeats `mute(ELEMENT_COLORS[x], 0.55, 0.72)` four times and the 0.9 ring alpha three times. Name them `RING_MUTE_SAT`, `RING_MUTE_LIGHT` and `RING_ALPHA`, add a file-local `ringTint(element)`, and pin the values in `hud-portraits.test.ts`. Rendering stays identical.
