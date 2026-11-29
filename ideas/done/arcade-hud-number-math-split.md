---
status: done
added: 2026-11-29
---

# Split arcade-hud damage-number math

sim: no | size: small

After arcade-hud-meter-math-split merges: move the damage-number helpers out of src/game/hud/arcade-hud.ts into src/game/hud/damage-number-math.ts with a test. Existing HUD tests pass unchanged.
