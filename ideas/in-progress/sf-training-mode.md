---
status: in-progress
added: 2026-11-12
---

Status (2026-11-27 triage): dummy and trainingLaunch wiring merged (train-a2, 0c2a284c); remaining: input display, frame data, hitbox viewer, combo trainer.
Status (2026-11-27 train-a3): pure panel model (reset, infinite meter, dummy behaviour rows) in src/game/app/training-panel-model.ts; menu wiring not started.

# Training mode

Status: A1 dummy merged (src/game/app/training-dummy.ts); A2 wiring (trainingLaunch in training-setup.ts) in progress.

Source of the idea: Street Fighter II / Marvel vs Capcom. Dummy that can be set to stand, guard, jump, counter; input display, frame data, reset position, infinite meter. Pairs with replays-and-training.

## Follow-up (2026-11-16)

Add: hitbox viewer, frame data display and a combo trainer. Hitbox viewer and frame data are render-only reads of sim state; a combo trainer may need new sim-side dummy options (SIM_VERSION bump if so). Size L. GPU-suitable: no. Owner-gated: no.
