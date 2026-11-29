---
status: idea
added: 2026-11-29
sim: no
size: S
---

# Live input display in training mode

Slice D of `replays-and-training` (the viewer already has `src/game/app/input-display.ts`, six command runs per fighter with hold ticks). Show the same chips live for the player in the training panel, fed from the commands the sim already receives; no sim change.

Files: src/game/app/input-display.ts, src/game/app/training-panel-view.ts, src/game/app/training-input-display.dom.test.ts
Sim: no
Tests: a dom test that feeds a command run and checks the chips and the aria-pressed toggle; an existing-viewer regression via input-display tests.
Acceptance: toggle "Inputs" in the training panel; chips update each tick; off by default; no change to the viewer.
