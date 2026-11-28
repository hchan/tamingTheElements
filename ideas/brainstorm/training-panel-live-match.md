---
status: idea
added: 2026-11-28
---

# Wire the training panel to a live training match

## Goal
The `#training` page (Help > Training) shows the panel and held keys but no match runs: onChange/onReset are no-ops. Launch `trainingLaunch` (src/game/app/training-setup.ts) beside the panel and feed dummy mode, infinite meter and reset to it; show the input display over the arena.

## Sim-blocked
no (infinite meter may need a sim hook; check first)

## Shared files
`src/main.css` not needed; HUD files claimed per agent.
