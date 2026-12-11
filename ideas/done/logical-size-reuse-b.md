---
status: done
added: 2026-12-08
sim: no
size: S
---

# Logical size reuse (b)

src/game/fx/weather-fx.ts (W/H) and src/game/hud/hud-math.ts (edgeGrainFlecks W/H) hardcode 1280 and 720. Use LOGICAL_WIDTH / LOGICAL_HEIGHT from src/game/boot/viewport.ts. Behaviour identical; viewport.ts only has a type import of Phaser, so hud-math stays pure.
