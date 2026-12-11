---
status: done
sim: no
size: S
added: 2026-12-08
---

# HUD portraits ready pulse alpha const

`src/game/hud/hud-portraits.ts` uses a bare `0.95` ring alpha for the non-ready branch of the active portrait ring. Name it `READY_PULSE_ALPHA`, export it, and pin the value in `hud-portraits.test.ts`. Rendering stays identical.
