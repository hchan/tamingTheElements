---
status: done
sim: no
size: S
added: 2026-12-08
---

# fx TICK_MS dedupe

Six files under src/game/fx (ability-motion-view, cc-fx-look, defence-fx, super-cinematic, terrain-fx, weather-fx) each declare a private `TICK_MS = 20`. Import the sim constant from `@core/index` (or menu-index) instead, keeping re-exports where other files import it. Behaviour-preserving.
