---
status: done
added: 2026-11-28
---

# Wire the training panel to a live training match

## Goal
The `#training` page (Help > Training) shows the panel and held keys but no match runs: onChange/onReset are no-ops. Launch `trainingLaunch` (src/game/app/training-setup.ts) beside the panel and feed dummy mode, infinite meter and reset to it; show the input display over the arena.

## Sim-blocked
no (infinite meter may need a sim hook; check first)

## Shared files
`src/main.css` not needed; HUD files claimed per agent.

## Shipped
Help > Training runs a live match against a TrainingDummy (trainingSession in training-setup.ts, runner in training.ts); the panel dummy mode reaches the live dummy and Reset (and a finished match) restarts it. Infinite meter is not wired (needs a sim hook, see ideas/brainstorm/training-infinite-meter-sim-hook.md); panel placement is in ideas/brainstorm/training-page-layout-arena-beside-panel.md. Real-game screenshot checked via tests/e2e/training-live.spec.ts.
