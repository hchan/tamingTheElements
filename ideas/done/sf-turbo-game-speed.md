---
status: done
added: 2026-11-12
---

# Game speed option

Source of the idea: Street Fighter II / Marvel vs Capcom. Selectable game speed (Normal, Turbo) as a sim tick-rate multiplier applied outside the sim (the sim stays 50 Hz and deterministic). Also a hit-stop strength setting.

Done: Settings "Game speed" (Normal / Fast 1.25x / Turbo 1.5x), device-local, scales the FixedStepDriver accumulator; forced 1x online and in replays. See `src/game/platform/game-speed-setting.ts` and `src/ui/screens/settings-speed.ts`. Hit-stop strength was skipped.
