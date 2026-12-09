---
status: done
added: 2026-12-08
sim: no
size: S
---

# One NOMINAL_FRAME_MS constant for the HUD

`1000 / 60` is written in `newHudFlags` (hud-ctx.ts) and the default `dtMs` of `stepTrail` (slim-hud.ts), and hud-ctx.test.ts repeats it as 16.667.
Export `NOMINAL_FRAME_MS` from hud-ctx.ts and use it in all three. Acceptance: `1000 / 60` appears once under src/game/hud outside tests.
