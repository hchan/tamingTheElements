---
status: done
added: 2026-11-29
---

# Split arcade-hud meter math

sim: no | size: small

src/game/hud/arcade-hud.ts is 489 lines. Move the meter helpers (about lines 228-297) into src/game/hud/meter-math.ts with a meter-math.test.ts that imports from it. Existing HUD tests pass unchanged. Run before arcade-hud-number-math-split (same file).
